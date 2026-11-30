import "server-only";
// KI-Vorprüfung auf Behördenseite.
// 1. Evidenz deterministisch aus den (Mock-)Registern sammeln (Firmenbuch, WiEReG-Register, ZMR, Sanktions-/PEP-Liste, Rechtsgrundlagen).
// 2. Regelbasierte Vorbefunde ableiten (nachvollziehbar, auch ohne Modell).
// 3. gpt-6.1-sol formuliert Ampel, Risikowert, Zusammenfassung und Befunde (Structured Output) – nur Empfehlung, keine Entscheidung.
import type { AiReview, FieldValue, Finding, Submission } from "./types";
import { getSubmission, transition, updateSubmission } from "./store";
import { llm, MODELS, MOCK_MODE } from "./llm";
import { missingFields } from "@/data/forms";
import { getCompany } from "@/data/companies";
import { getDuty, sizeClass } from "@/data/duties";
import { getLegalExcerpt } from "@/data/legal";
import {
  lookupFirmenbuch,
  lookupFirmenbuchByCompany,
  lookupWiEReG,
  lookupZmr,
  normalizeName,
  screenPerson,
  type FirmenbuchEntry,
  type ScreeningResult,
  type WiEReGEntry,
  type ZmrPerson,
} from "@/data/registers";

export type ReviewMode = "llm" | "regelwerk";
export type ExtendedReview = AiReview & { mode?: ReviewMode; durationMs?: number };

export const REVIEW_MODEL_LABEL = `${MODELS.reasoning} (Azure AI Foundry)`;
const RULES_LABEL = "Regelwerk (deterministisch, ohne Sprachmodell)";

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------
type Row = Record<string, FieldValue>;
const fv = (sub: Submission, key: string) => (sub.data[key] as FieldValue | undefined)?.value ?? null;
const rows = (sub: Submission, section: string) => ((sub.data[section] as Row[] | undefined) ?? []).filter(Boolean);
const str = (v: unknown) => (v === null || v === undefined ? "" : String(v)).trim();
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const sameName = (a: string, b: string) => normalizeName(a) === normalizeName(b);
const fmtDate = (iso: string) => {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("de-AT", { day: "2-digit", month: "2-digit", year: "numeric" });
};
const pct = (n: number) => `${n.toLocaleString("de-AT", { maximumFractionDigits: 2 })} %`;
const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};
const normReg = (s: string) => s.toLowerCase().replace(/^fn\s*/, "").replace(/\s+/g, "");
const isAustria = (s: string) => /^(österreich|oesterreich|austria|at)$/i.test(s.trim());

// ---------------------------------------------------------------------------------------------
// Erwartete Eigentümer laut Firmenbuch (inkl. anhängigem Antrag)
// ---------------------------------------------------------------------------------------------
export type ExpectedOwner = {
  name: string;
  birthDate?: string;
  sharePct: number; // nach anhängigem Antrag, falls vorhanden
  sharePctCurrent: number; // laut aktueller Eintragung
  type: "direkt" | "indirekt";
  via?: string;
  viaRegNr?: string;
  isBeneficialOwner: boolean; // > 25 %
};

type PendingTransfer = { amountEUR: number; from: string; to: string; filedAt: string; subject: string };

function parsePendingTransfer(fb: FirmenbuchEntry): PendingTransfer | undefined {
  for (const p of fb.pendingApplications ?? []) {
    const m = p.subject.match(/Stammeinlage\s+([\d.]+)\s*€\)\s*(.+?)\s*→\s*(.+?)(?:,|$)/);
    if (m) return { amountEUR: parseInt(m[1].replace(/\./g, ""), 10), from: m[2].trim(), to: m[3].trim(), filedAt: p.filedAt, subject: p.subject };
  }
  return undefined;
}

function expectedOwners(fb: FirmenbuchEntry): { owners: ExpectedOwner[]; pending?: PendingTransfer; derivable: boolean } {
  const pending = parsePendingTransfer(fb);
  const capital = fb.stammkapitalEUR ?? 0;
  const delta = pending && capital ? (pending.amountEUR / capital) * 100 : 0;
  const owners: ExpectedOwner[] = [];
  let derivable = true;
  for (const sh of fb.shareholders) {
    if (sh.kind === "natürliche Person") {
      let after = sh.sharePct;
      if (pending && sameName(pending.from, sh.name)) after -= delta;
      if (pending && sameName(pending.to, sh.name)) after += delta;
      owners.push({ name: sh.name, birthDate: sh.birthDate, sharePct: after, sharePctCurrent: sh.sharePct, type: "direkt", isBeneficialOwner: after > 25 });
      continue;
    }
    const sub = sh.firmenbuchNr ? lookupFirmenbuch(sh.firmenbuchNr) : undefined;
    if (!sub || sub.foreign || sub.legalForm === "Privatstiftung" || !sub.shareholders.length) {
      derivable = false;
      continue;
    }
    for (const inner of sub.shareholders) {
      if (inner.kind !== "natürliche Person" || inner.sharePct <= 50) continue;
      owners.push({
        name: inner.name, birthDate: inner.birthDate, sharePct: sh.sharePct, sharePctCurrent: sh.sharePct, type: "indirekt",
        via: sub.name, viaRegNr: sub.fn, isBeneficialOwner: sh.sharePct > 25,
      });
    }
  }
  return { owners, pending, derivable };
}

// ---------------------------------------------------------------------------------------------
// Vergleich „Gemeldet vs. Register“ (für Behörden-UI und als Evidenz)
// ---------------------------------------------------------------------------------------------
export type CompareStatus = "gleich" | "abweichend" | "fehlt" | "neu" | "entfällt";
export type CompareRow = { label: string; reported: string; register: string; source: string; status: CompareStatus; field?: string };
export type OwnerCompare = {
  name: string;
  reportedPct: number | null;
  wieregPct: number | null; // aktueller Registerstand WiEReG
  firmenbuchPct: number | null; // laut Firmenbuch (nach anhängigem Antrag)
  firmenbuchCurrentPct: number | null;
  type?: string;
  via?: string;
  status: "bestätigt" | "neu" | "geändert" | "abweichend" | "nicht gemeldet" | "entfällt";
  note?: string;
  field?: string;
};
export type Comparison = {
  kind: "wiereg" | "jahresabschluss" | "sonstige";
  fn?: string;
  rows: CompareRow[];
  owners: OwnerCompare[];
  pendingNote?: string;
};

export function buildComparison(sub: Submission): Comparison {
  const fb = lookupFirmenbuch(str(fv(sub, "rt_stammzahl") ?? fv(sub, "fn"))) ?? lookupFirmenbuchByCompany(sub.companyId);
  if (sub.formId === "wiereg-meldung") {
    const reg = lookupWiEReG(sub.companyId);
    const rowsOut: CompareRow[] = [];
    const cmp = (label: string, field: string, register: string | undefined, source: string) => {
      const reported = str(fv(sub, field));
      const status: CompareStatus = !register ? "fehlt" : !reported ? "fehlt" : sameName(reported, register) || reported === register ? "gleich" : "abweichend";
      rowsOut.push({ label, reported: reported || "–", register: register || "–", source, status, field });
    };
    cmp("Name", "rt_name", fb?.name, "Firmenbuch");
    cmp("Stammzahl", "rt_stammzahl", fb?.fn, "Firmenbuch");
    cmp("Sitz", "rt_sitz", fb?.seat, "Firmenbuch");
    cmp("Geschäftsanschrift", "rt_anschrift", fb?.address, "Firmenbuch");
    const ultimate = rows(sub, "oberste_rechtstraeger");
    ultimate.forEach((u, i) => {
      const fbSh = fb?.shareholders.find((s) => s.kind === "juristische Person" && (sameName(s.name, str(u.name?.value)) || normReg(s.firmenbuchNr ?? "") === normReg(str(u.registernummer?.value))));
      const register = fbSh?.firmenbuchNr ?? "";
      const reported = str(u.registernummer?.value);
      rowsOut.push({
        label: `Registernr. ${str(u.name?.value) || "oberster Rechtsträger"}`,
        reported: reported || "–",
        register: register || "–",
        source: "Firmenbuch",
        status: !register ? "fehlt" : normReg(reported) === normReg(register) ? "gleich" : "abweichend",
        field: `oberste_rechtstraeger[${i}].registernummer`,
      });
    });

    const exp = fb ? expectedOwners(fb) : { owners: [], derivable: false as const, pending: undefined };
    const reported = rows(sub, "eigentuemer");
    const owners: OwnerCompare[] = [];
    const seen = new Set<string>();
    reported.forEach((r, i) => {
      const name = `${str(r.vorname?.value)} ${str(r.nachname?.value)}`.trim();
      seen.add(normalizeName(name));
      const reg0 = reg?.owners.find((o) => sameName(`${o.firstName} ${o.lastName}`, name));
      const e = exp.owners.find((o) => sameName(o.name, name));
      const rp = num(r.anteil?.value);
      let status: OwnerCompare["status"] = "bestätigt";
      let note: string | undefined;
      if (!reg0) status = "neu";
      else if (rp !== null && reg0.sharePct !== rp) status = "geändert";
      if (e && rp !== null && Math.abs(e.sharePct - rp) > 0.01) {
        status = "abweichend";
        note = `Firmenbuch ergibt ${pct(e.sharePct)}`;
      } else if (e && exp.pending && e.sharePct !== e.sharePctCurrent) {
        note = `entspricht anhängigem Firmenbuchantrag vom ${fmtDate(exp.pending.filedAt)}`;
      }
      owners.push({
        name, reportedPct: rp, wieregPct: reg0?.sharePct ?? null, firmenbuchPct: e?.sharePct ?? null, firmenbuchCurrentPct: e?.sharePctCurrent ?? null,
        type: str(r.art?.value) || undefined, via: str(r.oberster_rechtstraeger?.value) || undefined, status, note, field: `eigentuemer[${i}]`,
      });
    });
    for (const o of reg?.owners ?? []) {
      const name = `${o.firstName} ${o.lastName}`;
      if (seen.has(normalizeName(name))) continue;
      seen.add(normalizeName(name));
      const e = exp.owners.find((x) => sameName(x.name, name));
      const still = e ? e.isBeneficialOwner : !exp.derivable;
      owners.push({
        name, reportedPct: null, wieregPct: o.sharePct, firmenbuchPct: e?.sharePct ?? null, firmenbuchCurrentPct: e?.sharePctCurrent ?? null,
        type: o.type, via: o.viaEntity, status: still ? "nicht gemeldet" : "entfällt",
        note: still ? "im Register, aber nicht mehr gemeldet" : "unter Schwelle – zu Recht entfernt",
      });
    }
    for (const e of exp.owners) {
      if (seen.has(normalizeName(e.name))) continue;
      owners.push({
        name: e.name, reportedPct: null, wieregPct: null, firmenbuchPct: e.sharePct, firmenbuchCurrentPct: e.sharePctCurrent, type: e.type, via: e.via,
        status: e.isBeneficialOwner ? "nicht gemeldet" : "entfällt",
        note: e.isBeneficialOwner ? "laut Firmenbuch > 25 % – fehlt in der Meldung" : "≤ 25 % – kein wirtschaftlicher Eigentümer",
      });
    }
    return {
      kind: "wiereg",
      fn: fb?.fn,
      rows: rowsOut,
      owners,
      pendingNote: exp.pending ? `Anhängiger Firmenbuchantrag vom ${fmtDate(exp.pending.filedAt)}: ${exp.pending.subject}` : undefined,
    };
  }
  if (sub.formId === "jahresabschluss-offenlegung") {
    const company = getCompany(sub.companyId);
    const rowsOut: CompareRow[] = [];
    const firma = str(fv(sub, "firma"));
    rowsOut.push({ label: "Firma", reported: firma || "–", register: fb?.name ?? "–", source: "Firmenbuch", status: fb && sameName(firma, fb.name) ? "gleich" : "abweichend", field: "firma" });
    const fn = str(fv(sub, "fn"));
    rowsOut.push({ label: "Firmenbuchnummer", reported: fn || "–", register: fb?.fn ?? "–", source: "Firmenbuch", status: fb && normReg(fn) === normReg(fb.fn) ? "gleich" : "abweichend", field: "fn" });
    const derived = derivedSizeLabel(sub, company?.legalForm);
    const gk = str(fv(sub, "groessenklasse"));
    if (derived) rowsOut.push({ label: "Größenklasse", reported: gk || "–", register: derived, source: "§ 221 UGB, aus gemeldeten Kennzahlen", status: gk === derived ? "gleich" : "abweichend", field: "groessenklasse" });
    return { kind: "jahresabschluss", fn: fb?.fn, rows: rowsOut, owners: [] };
  }
  return { kind: "sonstige", rows: [], owners: [] };
}

const SIZE_LABEL: Record<string, string> = {
  Kleinst: "Kleinstkapitalgesellschaft",
  klein: "kleine Gesellschaft",
  mittelgroß: "mittelgroße Gesellschaft",
  groß: "große Gesellschaft",
};
function derivedSizeLabel(sub: Submission, legalForm?: string) {
  const bs = num(fv(sub, "bilanzsumme"));
  const rev = num(fv(sub, "umsatz"));
  const emp = num(fv(sub, "arbeitnehmer"));
  if (bs === null || rev === null || emp === null) return undefined;
  return SIZE_LABEL[sizeClass({ balanceSheetEUR: bs, revenueEUR: rev, employees: emp, legalForm: (legalForm ?? "GmbH") as never })];
}

// ---------------------------------------------------------------------------------------------
// Evidenz
// ---------------------------------------------------------------------------------------------
export type Evidence = {
  firmenbuch?: FirmenbuchEntry;
  firmenbuchUltimate: FirmenbuchEntry[];
  wiereg?: WiEReGEntry;
  persons: { name: string; birthDate?: string; zmr?: ZmrPerson; screening: ScreeningResult; field: string }[];
  sharesSum: number;
  missing: { section: string; field: string; label: string; index?: number }[];
  legal: { ref: string; title: string; excerpt: string }[];
  comparison: Comparison;
  checkedAgainst: string[];
};

export function gatherEvidence(sub: Submission): Evidence {
  const fbKey = str(fv(sub, "rt_stammzahl") ?? fv(sub, "fn"));
  const firmenbuch = (fbKey && lookupFirmenbuch(fbKey)) || lookupFirmenbuchByCompany(sub.companyId);
  const firmenbuchUltimate: FirmenbuchEntry[] = [];
  for (const sh of firmenbuch?.shareholders ?? []) {
    if (sh.kind === "juristische Person" && sh.firmenbuchNr) {
      const e = lookupFirmenbuch(sh.firmenbuchNr);
      if (e) firmenbuchUltimate.push(e);
    }
  }
  const isWe = sub.formId === "wiereg-meldung";
  const persons: Evidence["persons"] = [];
  if (isWe) {
    rows(sub, "eigentuemer").forEach((r, i) => {
      const name = `${str(r.vorname?.value)} ${str(r.nachname?.value)}`.trim();
      const bd = str(r.geburtsdatum?.value) || undefined;
      persons.push({ name, birthDate: bd, zmr: lookupZmr(name, bd), screening: screenPerson(name, bd), field: `eigentuemer[${i}]` });
    });
    const melder = str(fv(sub, "melder_name"));
    if (melder && !persons.some((p) => sameName(p.name, melder))) {
      const md = firmenbuch?.managingDirectors.find((m) => sameName(m.name, melder));
      persons.push({ name: melder, birthDate: md?.birthDate, zmr: lookupZmr(melder, md?.birthDate), screening: screenPerson(melder, md?.birthDate), field: "melder_name" });
    }
  }
  const sharesSum = rows(sub, "eigentuemer").filter((r) => str(r.art?.value) === "direkt").reduce((a, r) => a + (num(r.anteil?.value) ?? 0), 0);
  const legalIds = isWe ? ["wiereg-2", "wiereg-5", "wiereg-6", "wiereg-3"] : ["ugb-221", "ugb-277"];
  const legal = legalIds
    .map((id) => getLegalExcerpt(id))
    .filter((e): e is NonNullable<typeof e> => !!e)
    .map((e) => ({ ref: `${e.paragraph} ${e.law}`, title: e.title, excerpt: e.text.slice(0, 900) }));
  const checkedAgainst = isWe
    ? [
        "Firmenbuch",
        ...(firmenbuch?.documents?.length ? ["Firmenbuch – Urkundensammlung"] : []),
        "WiEReG-Register",
        "ZMR",
        "Sanktions-/PEP-Liste",
        ...(firmenbuchUltimate.some((e) => e.foreign) ? ["Ausländisches Register (Mock)"] : []),
      ]
    : ["Firmenbuch", "Finanzamt", "ÖGK"];
  return {
    firmenbuch,
    firmenbuchUltimate,
    wiereg: isWe ? lookupWiEReG(sub.companyId) : undefined,
    persons,
    sharesSum,
    missing: missingFields(sub.formId, sub.data),
    legal,
    comparison: buildComparison(sub),
    checkedAgainst,
  };
}

// ---------------------------------------------------------------------------------------------
// Regelbasierte Vorbefunde
// ---------------------------------------------------------------------------------------------
export function deterministicFindings(sub: Submission, ev: Evidence): Finding[] {
  return sub.formId === "jahresabschluss-offenlegung" ? jaFindings(sub, ev) : weFindings(sub, ev);
}

function weFindings(sub: Submission, ev: Evidence): Finding[] {
  const out: Finding[] = [];
  const fb = ev.firmenbuch;
  const fbRef = fb ? `Firmenbuch ${fb.fn}` : "Firmenbuch";
  const owners = rows(sub, "eigentuemer");

  if (!fb) out.push({ severity: "kritisch", field: "rt_stammzahl", message: "Stammzahl im Firmenbuch nicht gefunden – Rechtsträger nicht eindeutig identifizierbar.", evidence: "Firmenbuch-Abfrage ohne Treffer" });

  for (const r of ev.comparison.rows) {
    if (r.status !== "abweichend" || r.field?.startsWith("oberste")) continue;
    const recent = fb && /sitz|anschrift/i.test(fb.lastChangeNote) && r.field === "rt_anschrift" ? `, Eintragung ${fmtDate(fb.lastChange)}` : "";
    out.push({ severity: "warnung", field: r.field, message: `${r.label} „${r.reported}“ weicht vom Firmenbuch („${r.register}“${recent}) ab.`, evidence: fbRef });
  }

  // Treuhand
  const trustNote = fb?.shareholders.find((s) => /treuh/i.test(s.note ?? ""));
  const trustDeclared = owners.some((o) => o.treuhand?.value === true) || owners.some((o) => /treugeber/i.test(str(o.kontrollart?.value)));
  if (trustNote && !trustDeclared) {
    const doc = fb?.documents?.find((d) => /treuh/i.test(d.title));
    out.push({
      severity: "kritisch",
      field: "eigentuemer[0].treuhand",
      message: `Treuhandschaft als „nein“ gemeldet, laut Firmenbuch hält ${trustNote.name} die Anteile treuhändig. Treugeber nicht offengelegt.`,
      evidence: `${fbRef} – Urkundensammlung${doc ? `, ${doc.title} vom ${fmtDate(doc.date)}` : ""}`,
    });
  }

  // Sanktionen / PEP, ZMR, Ausweis
  for (const p of ev.persons) {
    const s = p.screening;
    if (s.status !== "kein Treffer") {
      const h = s.hits[0];
      const isPep = h.entry.list.startsWith("PEP");
      out.push({
        severity: isPep ? "warnung" : "kritisch",
        field: p.field,
        message: `${s.status === "Treffer" ? "Treffer" : "Möglicher Treffer"} auf ${h.entry.list.replace(" (Mock)", "")}: „${h.entry.name}“${h.entry.birthDate ? `, geb. ${fmtDate(h.entry.birthDate)}` : ""} (gemeldet: ${p.name}${p.birthDate ? `, geb. ${fmtDate(p.birthDate)}` : ""})         – Übereinstimmung ${Math.round(h.matchScore * 100)} % (Name ${Math.round(h.nameScore * 100)} %, Geburtsdatum ${h.birthDateMatch}).`,
               evidence: `Sanktions-/PEP-Liste (Mock) ${h.entry.id}, Ähnlichkeit ${Math.round(h.matchScore * 100)} %`,
      });
    }
  }
  owners.forEach((o, i) => {
    const name = `${str(o.vorname?.value)} ${str(o.nachname?.value)}`.trim();
    const residence = str(o.wohnsitzland?.value);
    const p = ev.persons.find((x) => x.field === `eigentuemer[${i}]`);
    const idType = str(o.ausweis_art?.value);
    const idNr = str(o.ausweis_nummer?.value);
    if (residence && !isAustria(residence)) {
      if (!idNr || !idType || /entfällt/.test(idType)) {
        out.push({ severity: "warnung", field: `eigentuemer[${i}].ausweis_nummer`, message: `${name}: kein Wohnsitz im Inland – Art und Nummer des amtlichen Lichtbildausweises fehlen (§ 5 Abs. 1 Z 1 WiEReG).`, evidence: "Pflichtangabe § 5 Abs. 1 WiEReG" });
      } else {
        out.push({ severity: "info", field: `eigentuemer[${i}].ausweis_nummer`, message: `${name}: Wohnsitz ${residence}, daher kein ZMR-Eintrag – Identität über ${idType} ${idNr} angegeben.`, evidence: "ZMR ohne Treffer (erwartet); § 5 Abs. 1 Z 1 WiEReG" });
      }
    } else if (residence && isAustria(residence) && !p?.zmr) {
      out.push({ severity: "warnung", field: `eigentuemer[${i}].wohnsitzland`, message: `${name}: Wohnsitz Österreich angegeben, aber kein Hauptwohnsitz im ZMR gefunden.`, evidence: "ZMR-Abfrage ohne Treffer" });
    }
  });

  // Anteile vs. Firmenbuch
  for (const o of ev.comparison.owners) {
    if (o.status === "abweichend") {
      out.push({ severity: "warnung", field: o.field, message: `${o.name}: gemeldeter Anteil ${pct(o.reportedPct ?? 0)} weicht vom Firmenbuch (${pct(o.firmenbuchPct ?? 0)}) ab.`, evidence: fbRef });
    } else if (o.status === "nicht gemeldet") {
      out.push({ severity: "kritisch", field: "eigentuemer", message: `${o.name} hält laut ${o.firmenbuchPct !== null ? "Firmenbuch" : "WiEReG-Register"} ${pct(o.firmenbuchPct ?? o.wieregPct ?? 0)}, ist aber nicht gemeldet.`, evidence: o.firmenbuchPct !== null ? fbRef : "WiEReG-Register" });
    }
  }
  const pending = fb ? parsePendingTransfer(fb) : undefined;
  if (pending && ev.comparison.owners.some((o) => o.reportedPct !== null && o.firmenbuchPct !== null && o.firmenbuchPct !== o.firmenbuchCurrentPct && o.status !== "abweichend")) {
    out.push({
      severity: "info",
      field: "eigentuemer",
      message: `Gemeldete Anteile entsprechen dem anhängigen Firmenbuchantrag vom ${fmtDate(pending.filedAt)} (${pending.from} → ${pending.to}, Stammeinlage ${pending.amountEUR.toLocaleString("de-AT")} €). Eintragung noch ausständig.`,
      evidence: `${fbRef} – anhängiger Antrag`,
    });
  }
  for (const o of ev.comparison.owners) {
    if (o.status === "neu" && (o.reportedPct ?? 0) > 25) {
      out.push({ severity: "info", field: o.field, message: `${o.name} wird mit ${pct(o.reportedPct ?? 0)} neu wirtschaftlicher Eigentümer (Schwelle: mehr als 25 %, § 2 Z 1 lit. a WiEReG).`, evidence: "WiEReG-Register (bisher nicht eingetragen)" });
    }
  }

  // Oberste Rechtsträger
  rows(sub, "oberste_rechtstraeger").forEach((u, i) => {
    const row = ev.comparison.rows.find((r) => r.field === `oberste_rechtstraeger[${i}].registernummer`);
    if (row?.status === "abweichend") {
      out.push({ severity: "warnung", field: row.field, message: `Registernummer ${row.reported} weicht vom Firmenbuch (${row.register}) ab – Zahlendreher oder anderer Rechtsträger.`, evidence: fbRef });
    }
    const entity = ev.firmenbuchUltimate.find((e) => sameName(e.name, str(u.name?.value)));
    const nominee = entity?.shareholders.find((s) => /nominee/i.test(`${s.name} ${s.note ?? ""}`));
    if (nominee) {
      out.push({
        severity: "warnung",
        field: `oberste_rechtstraeger[${i}].kontrolliert_durch`,
        message: `Gesellschafterin der ${entity!.name} ist eine Nominee-Gesellschaft (${nominee.name}); gemeldete Kontrolle durch „${str(u.kontrolliert_durch?.value) || "–"}“ ist nicht belegt.`,
        evidence: `${entity!.foreign ? "Ausländisches Register" : "Firmenbuch"} ${entity!.fn} (Mock)`,
      });
    }
  });

  // Befreiung § 6
  if (fv(sub, "befreiung_6") === true && fb?.shareholders.some((s) => s.kind === "juristische Person")) {
    out.push({ severity: "warnung", field: "befreiung_6", message: "Befreiung nach § 6 WiEReG angegeben, obwohl eine juristische Person Gesellschafterin ist.", evidence: `${fbRef}; § 6 Abs. 2 WiEReG` });
  }

  // Frist bei Änderungsmeldung
  const art = str(fv(sub, "meldungsart"));
  const stichtag = str(fv(sub, "aenderung_stichtag"));
  if (art === "Änderungsmeldung" && stichtag) {
    const due = addDays(stichtag, 28);
    const submitted = sub.submittedAt.slice(0, 10);
    if (submitted <= due) {
      out.push({ severity: "info", field: "aenderung_stichtag", message: `Meldefrist gewahrt: Änderung am ${fmtDate(stichtag)}, Frist bis ${fmtDate(due)}, eingereicht am ${fmtDate(submitted)}.`, evidence: "§ 5 Abs. 1 WiEReG (4 Wochen ab Kenntnis)" });
    } else {
      out.push({ severity: "warnung", field: "aenderung_stichtag", message: `Meldefrist überschritten: Änderung am ${fmtDate(stichtag)}, Frist bis ${fmtDate(due)}, eingereicht am ${fmtDate(submitted)}.`, evidence: "§ 5 Abs. 1 WiEReG; § 15 WiEReG" });
    }
  }

  // Geschäftsführung / Melder
  const melder = str(fv(sub, "melder_name"));
  const md = fb?.managingDirectors.find((m) => sameName(m.name, melder) && !m.until);
  if (melder && fb && !md && /Rechtsträger/.test(str(fv(sub, "melder_art")))) {
    out.push({ severity: "warnung", field: "melder_name", message: `Meldende Person ${melder} ist laut Firmenbuch nicht vertretungsbefugt.`, evidence: fbRef });
  } else if (md && Date.parse(sub.submittedAt) - Date.parse(md.since) < 90 * 86_400_000) {
    const z = ev.persons.find((p) => sameName(p.name, melder))?.zmr;
    out.push({
      severity: "info",
      field: "melder_name",
      message: `Geschäftsführung erst seit ${fmtDate(md.since)}${z ? `; Hauptwohnsitz in Österreich seit ${fmtDate(z.registeredSince)}` : ""}.`,
      evidence: `${fbRef}${z ? ", ZMR" : ""}`,
    });
  }

  // Jährliche Überprüfung
  const reg = ev.wiereg;
  if (reg?.nextAnnualReviewDue && reg.nextAnnualReviewDue < sub.submittedAt.slice(0, 10) && reg.lastReportAt < reg.nextAnnualReviewDue) {
    out.push({ severity: "info", field: "meldungsart", message: `Jährliche Bestätigung (fällig ${fmtDate(reg.nextAnnualReviewDue)}) nicht eingelangt.`, evidence: "WiEReG-Register" });
  }

  // Summe direkter Anteile
  if (ev.sharesSum > 100.01) out.push({ severity: "warnung", field: "eigentuemer", message: `Summe der direkten Anteile beträgt ${pct(ev.sharesSum)} (> 100 %).`, evidence: "Plausibilitätsprüfung" });

  // Pflichtfelder
  for (const m of ev.missing) {
    if (m.field.startsWith("ausweis")) continue; // oben fachlich bewertet
    out.push({ severity: "warnung", field: m.index !== undefined ? `${m.section}[${m.index}].${m.field}` : m.field, message: `Pflichtangabe „${m.label}“ fehlt.`, evidence: "Formularschema § 5 Abs. 1 WiEReG" });
  }
  return dedupe(out);
}

function jaFindings(sub: Submission, ev: Evidence): Finding[] {
  const out: Finding[] = [];
  const company = getCompany(sub.companyId);
  const derived = derivedSizeLabel(sub, company?.legalForm);
  const gk = str(fv(sub, "groessenklasse"));
  if (derived && gk && gk !== derived) {
    out.push({ severity: "warnung", field: "groessenklasse", message: `Angegebene Größenklasse „${gk}“ passt nicht zu den Kennzahlen – zwei von drei Merkmalen ergeben „${derived}“.`, evidence: "§ 221 UGB idF BGBl. II Nr. 318/2024" });
  }
  const frist = str(fv(sub, "frist"));
  const submitted = sub.submittedAt.slice(0, 10);
  if (frist && submitted > frist) {
    const days = Math.round((Date.parse(submitted) - Date.parse(frist)) / 86_400_000);
    out.push({ severity: "warnung", field: "erkl_datum", message: `Offenlegungsfrist ${fmtDate(frist)} um ${days} Tage überschritten – Zwangsstrafverfahren nach § 283 UGB möglich.`, evidence: "§ 277 Abs. 1 UGB" });
  } else if (frist) {
    out.push({ severity: "info", field: "erkl_datum", message: `Fristgerecht eingereicht (Frist ${fmtDate(frist)}).`, evidence: "§ 277 Abs. 1 UGB" });
  }
  if (fv(sub, "u_bilanz") !== true) out.push({ severity: "kritisch", field: "u_bilanz", message: "Bilanz fehlt.", evidence: "§ 277 UGB" });
  if (fv(sub, "u_anhang") !== true) out.push({ severity: "warnung", field: "u_anhang", message: "Anhang fehlt.", evidence: "§ 277 UGB" });
  if (/mittelgroß|groß/.test(derived ?? gk) && fv(sub, "u_lagebericht") !== true) out.push({ severity: "warnung", field: "u_lagebericht", message: "Lagebericht für mittelgroße/große Gesellschaft fehlt.", evidence: "§ 243 UGB" });
  for (const m of ev.missing) out.push({ severity: "warnung", field: m.field, message: `Pflichtangabe „${m.label}“ fehlt.`, evidence: "Formularschema" });
  return dedupe(out);
}

function dedupe(f: Finding[]) {
  const seen = new Set<string>();
  return f.filter((x) => {
    const k = `${x.field}|${x.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const SEV_ORDER = { kritisch: 0, warnung: 1, info: 2 } as const;
function scoreFrom(findings: Finding[]) {
  const s = findings.reduce((a, f) => a + (f.severity === "kritisch" ? 35 : f.severity === "warnung" ? 12 : 1), 3);
  return Math.min(100, s);
}
function verdictFrom(findings: Finding[]): AiReview["verdict"] {
  if (findings.some((f) => f.severity === "kritisch")) return "nicht plausibel";
  if (findings.some((f) => f.severity === "warnung")) return "prüfen";
  return "plausibel";
}

function fallbackSummary(sub: Submission, findings: Finding[], verdict: AiReview["verdict"]) {
  const k = findings.filter((f) => f.severity === "kritisch").length;
  const w = findings.filter((f) => f.severity === "warnung").length;
  const company = getCompany(sub.companyId)?.name ?? sub.companyId;
  if (verdict === "plausibel") return `Meldung von ${company} deckt sich mit den abgefragten Registern. Keine Abweichungen, die eine Rückfrage erfordern.`;
  if (verdict === "prüfen") return `Meldung von ${company} weitgehend plausibel; ${w} Abweichung${w === 1 ? "" : "en"} zum Registerstand sollte${w === 1 ? "" : "n"} vor der Freigabe geklärt werden.`;
  return `Meldung von ${company} widerspricht dem Registerstand in ${k} kritischen Punkt${k === 1 ? "" : "en"} (${w} weitere Abweichungen). Manuelle Prüfung und Rückfrage empfohlen.`;
}

// ---------------------------------------------------------------------------------------------
// Review (LLM + Fallback)
// ---------------------------------------------------------------------------------------------
const REVIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["verdict", "riskScore", "summary", "findings"],
  properties: {
    verdict: { type: "string", enum: ["plausibel", "prüfen", "nicht plausibel"] },
    riskScore: { type: "integer", description: "0 (unbedenklich) bis 100 (hochriskant)" },
    summary: { type: "string", description: "2–3 Sätze, sachlich, Deutsch (Österreich)" },
    findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["severity", "field", "message", "evidence"],
        properties: {
          severity: { type: "string", enum: ["info", "warnung", "kritisch"] },
          field: { type: ["string", "null"], description: "Feldpfad wie eigentuemer[0].anteil oder rt_anschrift" },
          message: { type: "string" },
          evidence: { type: "string", description: "Konkrete Registerquelle, z. B. 'Firmenbuch FN 287413 g' oder 'Sanktionsliste (Mock) EU-MOCK-0417'" },
        },
      },
    },
  },
} as const;

function compactData(sub: Submission) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(sub.data)) {
    if (Array.isArray(v)) out[k] = v.map((r) => Object.fromEntries(Object.entries(r).map(([kk, vv]) => [kk, { v: vv?.value ?? null, quelle: vv?.source }])));
    else out[k] = { v: v?.value ?? null, quelle: v?.source };
  }
  return out;
}

const SYSTEM = `Du bist der KI-Prüfassistent der Registerbehörde (BMF – Register der wirtschaftlichen Eigentümer bzw. Firmenbuch) in Österreich.
Du prüfst eine eingereichte Meldung auf Plausibilität gegen die bereitgestellten Registerauszüge (Firmenbuch, WiEReG-Register, ZMR, Sanktions-/PEP-Liste) und Rechtsgrundlagen.
Regeln:
- Stütze jede Aussage ausschließlich auf die bereitgestellte Evidenz. Erfinde keine Registerdaten, Nummern oder Paragraphen.
- Die regelbasierten Vorbefunde sind deterministisch berechnet und korrekt; übernimm sie inhaltlich (du darfst sie präzisieren, zusammenfassen, und Schweregrade begründet anpassen, aber keinen kritischen Befund weglassen).
- Ergänze nur Befunde, die eindeutig aus der Evidenz folgen.
- Jede Feststellung braucht im Feld evidence eine konkrete Quelle (z. B. "Firmenbuch FN 287413 g – anhängiger Antrag vom 04.11.2026", "Sanktionsliste (Mock) EU-MOCK-0417, Ähnlichkeit 92 %", "§ 5 Abs. 1 WiEReG").
- verdict: "nicht plausibel" wenn ein kritischer Befund vorliegt; "prüfen" bei Warnungen; sonst "plausibel".
- riskScore: 0–15 unauffällig, 16–50 klärungsbedürftig, 51–100 hohes Risiko.
- summary: 2–3 kurze Sätze, sachlich, in österreichischem Deutsch, für die Sachbearbeitung. Kein Urteil über Personen; du gibst nur eine Empfehlung, die Entscheidung trifft die Sachbearbeitung.
- Datumsangaben im Format TT.MM.JJJJ, Prozent als "35 %". Keine Emojis.`;

export async function reviewSubmission(sub: Submission): Promise<ExtendedReview> {
  const t0 = Date.now();
  const ev = gatherEvidence(sub);
  const pre = deterministicFindings(sub, ev);
  const fallback = (): ExtendedReview => {
    const findings = [...pre].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
    const verdict = verdictFrom(findings);
    return {
      verdict,
      riskScore: scoreFrom(findings),
      summary: fallbackSummary(sub, findings, verdict),
      findings,
      checkedAgainst: ev.checkedAgainst,
      model: RULES_LABEL,
      at: new Date().toISOString(),
      mode: "regelwerk",
      durationMs: Date.now() - t0,
    };
  };
  if (MOCK_MODE) return fallback();

  const duty = getDuty(sub.dutyId);
  const company = getCompany(sub.companyId);
  const payload = {
    heute: new Date().toISOString().slice(0, 10),
    einreichung: { id: sub.id, pflicht: duty?.title, rechtsgrundlage: duty?.legalBasis, eingereichtAm: sub.submittedAt, unternehmen: company?.name },
    gemeldeteDaten: compactData(sub),
    evidenz: {
      firmenbuch: ev.firmenbuch ?? "kein Eintrag gefunden",
      firmenbuchGesellschafter: ev.firmenbuchUltimate,
      wiederegRegisterAktuell: ev.wiereg ?? "kein Eintrag",
      personen: ev.persons.map((p) => ({
        name: p.name, geburtsdatum: p.birthDate, feld: p.field,
        zmr: p.zmr ?? "kein Hauptwohnsitz im ZMR",
        sanktionsPepScreening: { status: p.screening.status, hinweis: p.screening.note, treffer: p.screening.hits.map((h) => ({ liste: h.entry.list, id: h.entry.id, name: h.entry.name, geburtsdatum: h.entry.birthDate, aehnlichkeit: h.matchScore, namensaehnlichkeit: h.nameScore, geburtsdatumAbgleich: h.birthDateMatch })) },
      })),
      vergleichGemeldetVsRegister: ev.comparison,
      summeDirekterAnteile: ev.sharesSum,
      fehlendePflichtangaben: ev.missing,
    },
    rechtsgrundlagen: ev.legal,
    regelbasierteVorbefunde: pre,
  };

  try {
    const r = await llm().responses.create({
      model: MODELS.reasoning,
      reasoning: { effort: "medium" },
      input: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Prüfe diese Einreichung und gib das Ergebnis im Schema zurück.\n\n${JSON.stringify(payload)}` },
      ],
      text: { format: { type: "json_schema", name: "ki_vorpruefung", schema: REVIEW_SCHEMA as unknown as Record<string, unknown>, strict: true } },
    });
    const parsed = parseJson(r.output_text) as { verdict: AiReview["verdict"]; riskScore: number; summary: string; findings: { severity: Finding["severity"]; field: string | null; message: string; evidence: string }[] };
    if (!parsed?.verdict || !Array.isArray(parsed.findings)) throw new Error("Ungültige Modellantwort");
    let findings: Finding[] = parsed.findings.map((f) => ({ severity: f.severity, field: f.field ?? undefined, message: f.message, evidence: f.evidence || undefined }));
    // Kritische Vorbefunde dürfen nicht verloren gehen.
    for (const p of pre.filter((x) => x.severity === "kritisch")) {
      if (!findings.some((f) => f.severity === "kritisch" && (f.field === p.field || f.message.slice(0, 30) === p.message.slice(0, 30)))) findings.push(p);
    }
    findings = findings.sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]);
    let verdict = parsed.verdict;
    if (findings.some((f) => f.severity === "kritisch")) verdict = "nicht plausibel";
    else if (verdict === "nicht plausibel") verdict = "prüfen";
    let risk = Math.max(0, Math.min(100, Math.round(parsed.riskScore)));
    if (verdict === "nicht plausibel") risk = Math.max(risk, 60);
    if (verdict === "prüfen") risk = Math.min(Math.max(risk, 16), 59);
    if (verdict === "plausibel") risk = Math.min(risk, 20);
    return {
      verdict,
      riskScore: risk,
      summary: parsed.summary,
      findings,
      checkedAgainst: ev.checkedAgainst,
      model: REVIEW_MODEL_LABEL,
      at: new Date().toISOString(),
      mode: "llm",
      durationMs: Date.now() - t0,
    };
  } catch (e) {
    console.error("[review] LLM fehlgeschlagen, Regelwerk-Fallback:", e instanceof Error ? e.message : e);
    return fallback();
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const m = text.match(/\{[\s\S]*\}/);
    return m ? JSON.parse(m[0]) : undefined;
  }
}

// ---------------------------------------------------------------------------------------------
// Rückfrage-Text (gpt-6-luna)
// ---------------------------------------------------------------------------------------------
export async function draftRueckfrage(sub: Submission): Promise<{ text: string; model: string }> {
  const company = getCompany(sub.companyId);
  const findings = (sub.review?.findings ?? []).filter((f) => f.severity !== "info");
  const fallbackText = () => {
    const lines = findings.length
      ? findings.map((f, i) => `${i + 1}. ${f.message.replace(/\s+–\s+.*$/, "")}`)
      : ["1. Bitte bestätigen Sie die Richtigkeit der gemeldeten Angaben."];
    return `Sehr geehrte Damen und Herren,\n\nzu Ihrer Meldung ${sub.id} ersuchen wir um Klärung folgender Punkte:\n\n${lines.join("\n")}\n\nBitte übermitteln Sie die Ergänzungen samt Nachweisen binnen 14 Tagen über das Unternehmensserviceportal.\n\nMit freundlichen Grüßen\nMag. Lukas Berger\nBMF – Register der wirtschaftlichen Eigentümer`;
  };
  if (MOCK_MODE) return { text: fallbackText(), model: RULES_LABEL };
  try {
    const r = await llm().responses.create({
      model: MODELS.fast,
      input: [
        {
          role: "system",
          content:
            "Du formulierst für die österreichische Registerbehörde (BMF) eine kurze, höfliche, sachliche Rückfrage an ein Unternehmen. Österreichisches Amtsdeutsch, aber verständlich. Nummerierte Punkte, je Punkt: was unklar ist und welcher Nachweis benötigt wird. Keine Vorwürfe, keine Nennung interner Risikowerte oder Sanktionslisten-Details (nur 'Identität bitte durch Ausweiskopie bestätigen'). Frist 14 Tage, Einreichung über das Unternehmensserviceportal. Abschluss: 'Mit freundlichen Grüßen\nMag. Lukas Berger\nBMF – Register der wirtschaftlichen Eigentümer'. Nur den Brieftext ausgeben, ohne Betreffzeile, maximal 170 Wörter.",
        },
        { role: "user", content: JSON.stringify({ einreichung: sub.id, unternehmen: company?.name, befunde: findings.map((f) => ({ feld: f.field, befund: f.message, quelle: f.evidence })) }) },
      ],
    });
    const text = r.output_text?.trim();
    if (!text) throw new Error("leere Antwort");
    return { text, model: `${MODELS.fast} (Azure AI Foundry)` };
  } catch (e) {
    console.error("[draftRueckfrage] Fallback:", e instanceof Error ? e.message : e);
    return { text: fallbackText(), model: RULES_LABEL };
  }
}

// ---------------------------------------------------------------------------------------------
// Ablauf: Status setzen, prüfen, speichern (dedupliziert – Company-Seite ruft fire-and-forget auf)
// ---------------------------------------------------------------------------------------------
export const REVIEW_ACTOR = "KI-Prüfagent";
const g = globalThis as unknown as { __pbReviewRuns?: Map<string, Promise<Submission | undefined>> };
const runs = (g.__pbReviewRuns ??= new Map());

export function isReviewRunning(id: string) {
  return runs.has(id);
}

/** Markiert die Einreichung als „in Prüfung“ (History-Eintrag), falls noch nicht geschehen. */
export async function markReviewStarted(id: string) {
  return updateSubmission(id, (s) =>
    s.status === "eingereicht" || s.status === "in_pruefung"
      ? transition(s, "in_pruefung", "KI-Vorprüfung gestartet", REVIEW_ACTOR)
      : s,
  );
}

export function runReview(id: string): Promise<Submission | undefined> {
  const existing = runs.get(id);
  if (existing) return existing;
  const p = (async () => {
    const sub = await getSubmission(id);
    if (!sub) return undefined;
    const review = await reviewSubmission(sub);
    return updateSubmission(id, (s) => {
      const next = { ...s, review };
      const note = `KI-Vorprüfung abgeschlossen: ${review.verdict} (Risiko ${review.riskScore})`;
      // Status bleibt „in Prüfung“ – die Entscheidung trifft die Sachbearbeitung.
      return s.status === "in_pruefung" || s.status === "eingereicht" ? transition(next, "in_pruefung", note, REVIEW_ACTOR) : { ...next, history: [...s.history, { at: new Date().toISOString(), status: s.status, note, actor: REVIEW_ACTOR }] };
    });
  })().finally(() => runs.delete(id));
  runs.set(id, p);
  return p;
}