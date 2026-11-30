import "server-only";
import type { FunctionTool } from "openai/resources/responses/responses";
import { getCompany } from "@/data/companies";
import { getDuty, sizeClass, HOURLY_RATE_EUR } from "@/data/duties";
import { getForm, prefillFromRegisters } from "@/data/forms";
import { searchLaw } from "@/lib/search";
import { lookupFirmenbuchByCompany, lookupWiEReG } from "@/data/registers";
import { llm, MODELS } from "@/lib/llm";
import type { Company, Submission } from "@/lib/types";
import { getDocMeta, getFacts } from "./documents";
import { docSourceLabel, suggestUpdatesFromFacts } from "./docmap";
import { buildDutyItems, SAVINGS_SHARE } from "./duties";
import { applyUpdates, validateForm, type FieldUpdate, type Validation } from "./form";
import { daysBetween, fmtDate, relativeDays, todayISO } from "./format";
import type { AgentEvent, Citation, DutyItem, FormState } from "./types";

export type ToolContext = {
  companyId: string;
  form: FormState | null;
  docs: { id: string; filename: string }[];
  submissions: Submission[];
  mock: boolean;
  emit: (e: AgentEvent) => void;
};

const fn = (name: string, description: string, properties: Record<string, unknown> = {}, required: string[] = []): FunctionTool => ({
  type: "function",
  name,
  description,
  strict: false,
  parameters: { type: "object", properties, required, additionalProperties: false },
});

export const TOOL_DEFS: FunctionTool[] = [
  fn("get_company_profile", "Lädt die Stammdaten des Unternehmens aus den staatlichen Registern (Firmenbuch, Finanzamt, ÖGK, Statistik Austria, WiEReG-Register) inkl. offener Firmenbuchanträge. Once-only: diese Daten nie beim Nutzer erfragen."),
  fn(
    "list_applicable_duties",
    "Prüft den vom Staat kuratierten Pflichtenkatalog gegen das Unternehmensprofil. Liefert zutreffende Pflichten mit Rechtsgrundlage (RIS-Link), nächster Frist, Status und Aufwand in €, sowie nicht zutreffende Pflichten mit Begründung (z. B. CSRD/CSDDD-Schwellen).",
    { due_within_days: { type: "integer", description: "Optional: nur Pflichten mit Frist in den nächsten N Tagen hervorheben" } },
  ),
  fn("search_law", "Durchsucht Rechtstext-Auszüge aus dem RIS (WiEReG, UGB, UStG, ASVG, EStG, KommStG, GlBG). Für Zitate mit § und RIS-Link.", { query: { type: "string", description: "Suchbegriffe, z. B. 'WiEReG § 5 Änderung Frist'" } }, ["query"]),
  fn("estimate_savings", "Berechnet den jährlichen Aufwand (Stunden, €) aller zutreffenden Pflichten und die Einsparung mit dem Pflichtberichtsagenten (dokumentierte Annahme)."),
  fn(
    "prepare_form",
    "Öffnet das Meldeformular im rechten Bereich und füllt es aus den Registern vor (Once-only). Gibt fehlende Pflichtfelder und Hinweise zurück. Verfügbar: 'wiereg-meldung', 'jahresabschluss-offenlegung'.",
    { form_id: { type: "string", enum: ["wiereg-meldung", "jahresabschluss-offenlegung"] } },
    ["form_id"],
  ),
  fn(
    "update_form_fields",
    "Trägt Werte in das geöffnete Formular ein (aus Nutzerantworten oder Dokumenten) mit Herkunftsangabe. Für Eigentümer-Felder 'section'='eigentuemer' und 'row'=Name der Person; für oberste Rechtsträger 'section'='oberste_rechtstraeger' und 'row'=Name der Gesellschaft.",
    {
      updates: {
        type: "array",
        items: {
          type: "object",
          properties: {
            field: { type: "string", description: "Feld-Key, z. B. melder_email, aenderung_stichtag, anteil, geburtsort, staatsangehoerigkeit, ausweis_art, ausweis_nummer" },
            value: { type: ["string", "number", "boolean"] },
            source: { type: "string", enum: ["Ihre Eingabe", "Gesellschaftsvertrag.pdf", "KI-Vorschlag"] },
            section: { type: "string" },
            row: { type: "string" },
          },
          required: ["field", "value", "source"],
        },
      },
    },
    ["updates"],
  ),
  fn(
    "read_document",
    "Liest ein vom Nutzer hochgeladenes Dokument (z. B. Gesellschaftsvertrag/Abtretungsvertrag als PDF) und liefert strukturierte Fakten mit Belegstellen sowie Vorschläge für Formularfelder (suggested_updates), die du mit update_form_fields übernehmen kannst.",
    { doc_id: { type: "string", description: "ID des Dokuments; leer = zuletzt hochgeladenes" } },
  ),
  fn("validate_form", "Prüft das Formular deterministisch: Pflichtfelder, Anteile ergeben 100 %, > 25 %-Schwelle, E-Mail, Meldefrist. Vor jeder Aussage 'bereit zum Senden' aufrufen."),
];

export function toolLabel(name: string, args: Record<string, unknown>, ctx: ToolContext): string {
  switch (name) {
    case "get_company_profile":
      return "Lade Firmenbuchdaten";
    case "list_applicable_duties":
      return "Prüfe Pflichtenkatalog";
    case "search_law":
      return `Suche im RIS: ${String(args.query ?? "").slice(0, 48)}`;
    case "estimate_savings":
      return "Berechne Aufwand und Einsparung";
    case "prepare_form":
      return "Fülle Formular aus Registern vor";
    case "update_form_fields":
      return Array.isArray(args.updates) && args.updates.length === 1 ? "Trage Angabe ins Formular ein" : `Trage ${Array.isArray(args.updates) ? args.updates.length : ""} Angaben ins Formular ein`.replace("  ", " ");
    case "read_document": {
      const doc = ctx.docs.find((d) => d.id === args.doc_id) ?? ctx.docs.at(-1);
      return `Lese ${doc ? docSourceLabel(doc.filename) : "Dokument"}`;
    }
    case "validate_form":
      return "Prüfe Vollständigkeit und Plausibilität";
    default:
      return name;
  }
}

function companyProfile(c: Company) {
  const fb = lookupFirmenbuchByCompany(c.id);
  const reg = lookupWiEReG(c.id);
  return {
    name: c.name,
    rechtsform: c.legalForm,
    firmenbuchNr: c.firmenbuchNr,
    uid: c.uid,
    sitz: c.seat,
    anschrift: c.address,
    gegruendet: c.founded,
    oenace: `${c.oenace.code} ${c.oenace.label}`,
    beschaeftigte: c.employees,
    umsatzEUR: c.revenueEUR,
    bilanzsummeEUR: c.balanceSheetEUR,
    groessenklasse_221_UGB: sizeClass(c),
    exporte: c.exportsTo,
    importe: c.importsFrom,
    taetigkeiten: c.activities,
    geschaeftsfuehrung: c.managingDirectors,
    gesellschafter_laut_firmenbuch: c.shareholders,
    firmenbuch: fb && {
      gericht: fb.court,
      stammkapitalEUR: fb.stammkapitalEUR,
      letzteEintragung: `${fmtDate(fb.lastChange)} – ${fb.lastChangeNote}`,
      offeneAntraege: fb.pendingApplications ?? [],
      urkundensammlung: fb.documents ?? [],
    },
    wiereg_register: reg && {
      befreit_6: reg.exempt,
      letzteMeldung: `${fmtDate(reg.lastReportAt)} (${reg.lastReportType})`,
      naechsteJaehrlicheUeberpruefung: reg.nextAnnualReviewDue,
      gemeldete_eigentuemer: reg.owners.map((o) => `${o.firstName} ${o.lastName} ${o.type} ${o.sharePct} %${o.viaEntity ? ` über ${o.viaEntity}` : ""}`),
    },
    quellen: c.sources,
  };
}

async function assessUnclear(company: Company, items: DutyItem[]): Promise<DutyItem[]> {
  const unclear = items.filter((d) => d.applies === "prüfen");
  if (!unclear.length) return items;
  try {
    const res = await llm().responses.create(
      {
        model: MODELS.reasoning,
        reasoning: { effort: "low" },
        instructions:
          "Du bist Jurist:in im österreichischen Unternehmensrecht. Beurteile für jede Pflicht, ob sie das Unternehmen betrifft. Nutze nur die gegebenen Fakten. Wenn unklar, bleibe bei 'prüfen' und sage, welche Information fehlt. Antworte knapp auf Deutsch.",
        input: JSON.stringify({ unternehmen: companyProfile(company), pflichten: unclear.map((d) => ({ id: d.id, titel: d.title, rechtsgrundlage: d.legalBasis, regel: d.reason, anwendbar_wenn: getDuty(d.id)?.appliesWhen })) }),
        text: {
          format: {
            type: "json_schema",
            name: "assessment",
            strict: true,
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["items"],
              properties: {
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["id", "applies", "reason"],
                    properties: { id: { type: "string" }, applies: { type: "string", enum: ["ja", "nein", "prüfen"] }, reason: { type: "string" } },
                  },
                },
              },
            },
          },
        },
      },
      { timeout: 25_000 },
    );
    const parsed = JSON.parse(res.output_text) as { items: { id: string; applies: DutyItem["applies"]; reason: string }[] };
    return items.map((d) => {
      const a = parsed.items.find((x) => x.id === d.id);
      return a ? { ...d, applies: a.applies, reason: a.reason, assessedBy: "Regelwerk + KI" } : d;
    });
  } catch {
    return items;
  }
}

function validationSummary(v: Validation) {
  return {
    gueltig: v.valid,
    fehler: v.errors.map((e) => e.message),
    hinweise: v.warnings.map((w) => w.message),
    kapitalstruktur: `${v.capital.segments.map((s) => `${s.label} ${s.pct} %`).join(", ")} = ${v.capital.total} %`,
    meldefrist: v.deadline ? `${fmtDate(v.deadline.date)} (${relativeDays(v.deadline.daysLeft)})` : undefined,
  };
}

function ensureForm(ctx: ToolContext, formId: string): FormState {
  if (ctx.form && ctx.form.formId === formId && ctx.form.companyId === ctx.companyId) return ctx.form;
  const schema = getForm(formId)!;
  const form: FormState = {
    formId,
    dutyId: schema.dutyId,
    companyId: ctx.companyId,
    title: schema.title,
    authority: schema.authority,
    data: prefillFromRegisters(formId, ctx.companyId),
    changed: ["*"],
    version: 1,
  };
  ctx.form = form;
  ctx.emit({ type: "form", form });
  return form;
}

export type ToolResult = { output: unknown; summary?: string };

export async function runTool(name: string, args: Record<string, unknown>, ctx: ToolContext): Promise<ToolResult> {
  const company = getCompany(ctx.companyId);
  if (!company) return { output: { error: "Unbekanntes Unternehmen" } };

  switch (name) {
    case "get_company_profile":
      return { output: companyProfile(company), summary: `${company.firmenbuchNr} · ${company.employees} Beschäftigte` };

    case "list_applicable_duties": {
      let items = buildDutyItems(company, ctx.submissions);
      if (!ctx.mock) items = await assessUnclear(company, items);
      ctx.emit({ type: "duties", companyId: company.id, duties: items });
      const within = typeof args.due_within_days === "number" ? args.due_within_days : undefined;
      const applicable = items.filter((d) => d.applies !== "nein");
      const short = (d: DutyItem) => ({
        id: d.id,
        titel: d.title,
        rechtsgrundlage: d.legalBasis,
        link: d.url,
        behoerde: d.authority,
        begruendung: d.reason,
        haeufigkeit: d.frequency,
        naechste_frist: d.nextDeadline ? `${fmtDate(d.nextDeadline)}${d.nextDeadlineNote ? ` (${d.nextDeadlineNote})` : ""}` : d.deadlineRule,
        status: d.status,
        aufwand_je_meldung_EUR: d.costPerFilingEUR,
        aufwand_pro_jahr_EUR: d.annualCostEUR,
        formular_verfuegbar: !!d.formId,
        anwendbar: d.applies,
      });
      return {
        output: {
          heute: todayISO(),
          zutreffend: applicable.map(short),
          faellig_im_zeitraum: within !== undefined ? applicable.filter((d) => d.nextDeadline && daysBetween(todayISO(), d.nextDeadline) <= within).map((d) => d.id) : undefined,
          nicht_zutreffend: items.filter((d) => d.applies === "nein").map((d) => ({ id: d.id, titel: d.shortTitle, begruendung: d.reason, link: d.url })),
          stundensatz_annahme_EUR: HOURLY_RATE_EUR,
        },
        summary: `${applicable.length} von ${items.length} Pflichten treffen zu`,
      };
    }

    case "search_law": {
      const { hits, backend } = await searchLaw(String(args.query ?? ""), 3);
      const citations: Citation[] = hits.map((h) => ({ label: h.citation, title: h.title, url: h.url, source: "RIS" }));
      if (citations.length) ctx.emit({ type: "citations", citations });
      return {
        output: hits.map((h) => ({ zitat: h.citation, art: h.kind, titel: h.title, ris_link: h.url, auszug: h.text.slice(0, 900) })),
        summary: (hits.length ? hits.map((h) => h.citation).join(", ") : "keine Treffer") + (backend === "aisearch" ? " · AI Search" : ""),
      };
    }

    case "estimate_savings": {
      const items = buildDutyItems(company, ctx.submissions).filter((d) => d.applies === "ja");
      const rows = items.map((d) => ({ pflicht: d.shortTitle, meldungen_pro_jahr: Math.round(d.filingsPerYear * 100) / 100, stunden_pro_jahr: Math.round(((d.estMinutes * d.filingsPerYear) / 60) * 10) / 10, kosten_pro_jahr_EUR: d.annualCostEUR }));
      const hours = rows.reduce((a, r) => a + r.stunden_pro_jahr, 0);
      const cost = rows.reduce((a, r) => a + r.kosten_pro_jahr_EUR, 0);
      return {
        output: {
          pflichten: rows,
          summe_stunden_pro_jahr: Math.round(hours),
          summe_kosten_pro_jahr_EUR: Math.round(cost),
          annahme: `Vollkosten ${HOURLY_RATE_EUR} €/h; Agent reduziert den Aufwand je Meldung um rund zwei Drittel (Vorbefüllung aus Registern, Dokumente lesen, Prüfung vor Einreichung – Annahme, im Pilot zu messen).`,
          einsparung_stunden_pro_jahr: Math.round(hours * SAVINGS_SHARE),
          einsparung_EUR_pro_jahr: Math.round(cost * SAVINGS_SHARE),
          beispiel_wiereg: "WiEReG-Änderungsmeldung: ca. 90 min ohne Hilfe → ca. 15 min mit Agent (nur fehlende Angaben, Dokument wird gelesen).",
        },
        summary: `≈ ${Math.round(hours * SAVINGS_SHARE)} h / Jahr Einsparung`,
      };
    }

    case "prepare_form": {
      const formId = String(args.form_id ?? "wiereg-meldung");
      if (!getForm(formId)) return { output: { error: `Formular ${formId} nicht verfügbar` } };
      const form = ensureForm(ctx, formId);
      const v = validateForm(form);
      const fb = lookupFirmenbuchByCompany(company.id);
      return {
        output: {
          formular: form.title,
          empfaenger: form.authority,
          vorbefuellt_aus: ["Firmenbuch", "WiEReG-Register", "ZMR"],
          eigentuemer: ((form.data.eigentuemer as Record<string, { value: unknown; source?: string }>[]) ?? []).map((r) => ({
            name: `${r.vorname?.value} ${r.nachname?.value}`,
            art: r.art?.value,
            anteil: r.anteil?.value ?? null,
            anteil_quelle: r.anteil?.source,
            ueber: r.oberster_rechtstraeger?.value || undefined,
          })),
          meldungsart: (form.data.meldungsart as { value: unknown })?.value,
          offene_firmenbuchantraege: fb?.pendingApplications ?? [],
          fehlende_pflichtangaben: v.missing.map((m) => `${m.label}${m.owner ? ` (${m.owner})` : ""}`),
          pruefung: validationSummary(v),
          hinweis: "Fehlende Angaben gezielt erfragen oder aus einem hochgeladenen Dokument (Gesellschaftsvertrag/Abtretungsvertrag) lesen.",
        },
        summary: v.missing.length === 1 ? "1 Angabe fehlt" : `${v.missing.length} Angaben fehlen`,
      };
    }

    case "update_form_fields": {
      if (!ctx.form) return { output: { error: "Kein Formular geöffnet – zuerst prepare_form aufrufen." } };
      const updates = (Array.isArray(args.updates) ? args.updates : []) as FieldUpdate[];
      const { form, applied, rejected } = applyUpdates(ctx.form, updates);
      ctx.form = form;
      ctx.emit({ type: "form", form });
      const v = validateForm(form);
      return { output: { uebernommen: applied.length, abgelehnt: rejected, pruefung: validationSummary(v) }, summary: applied.length === 1 ? "1 Feld aktualisiert" : `${applied.length} Felder aktualisiert` };
    }

    case "read_document": {
      const doc = ctx.docs.find((d) => d.id === args.doc_id) ?? ctx.docs.at(-1);
      if (!doc) return { output: { error: "Kein Dokument hochgeladen." } };
      const meta = await getDocMeta(doc.id);
      const facts = await getFacts(doc.id, { mock: ctx.mock });
      const form = ctx.form ?? (company.id && facts.shareholders_after.length ? ensureForm(ctx, "wiereg-meldung") : null);
      const source = docSourceLabel(meta?.filename ?? doc.filename);
      const suggested = form ? suggestUpdatesFromFacts(form, facts, source) : [];
      return {
        output: { dokument: meta?.filename ?? doc.filename, fakten: facts, suggested_updates: suggested },
        summary: `${facts.shareholders_after.length} Gesellschafter, Stichtag ${fmtDate(facts.date_of_change)}`,
      };
    }

    case "validate_form": {
      if (!ctx.form) return { output: { error: "Kein Formular geöffnet." } };
      const v = validateForm(ctx.form);
      return { output: validationSummary(v), summary: v.valid ? "Formular vollständig" : v.errors.length === 1 ? "1 offener Punkt" : `${v.errors.length} offene Punkte` };
    }
    default:
      return { output: { error: `Unbekanntes Werkzeug ${name}` } };
  }
}
