// Mock-Daten für Demo – Formularschemata und deterministische Vorbefüllung aus (Mock-)Registern.
//
// Konvention für FormData:
//   - nicht wiederholbare Felder: data[field.key] = FieldValue   (Feld-Keys sind je Formular eindeutig)
//   - wiederholbare Sektionen:     data[section.id] = Record<field.key, FieldValue>[]
// `value: null` bedeutet: dem Staat nicht bekannt → Agent fragt nach bzw. liest das hochgeladene Dokument.
import type { FieldValue, FormData, FormSchema, Shareholder } from "@/lib/types";
import { getCompany } from "./companies";
import { countryName, sizeClass } from "./duties";
import {
  lookupFirmenbuch,
  lookupFirmenbuchByCompany,
  lookupWiEReG,
  lookupZmr,
  normalizeName,
  type WiEReGOwner,
} from "./registers";

// ---------------------------------------------------------------------------------------------
// Schemata
// ---------------------------------------------------------------------------------------------

/**
 * Nachgebildet der WiEReG-Meldung über das Unternehmensserviceportal (USP), Inhalte gem. § 5 Abs. 1 WiEReG:
 * Rechtsträger, Meldungsart, Meldepflichtiger/Parteienvertreter, wirtschaftliche Eigentümer (Name, Geburtsdatum/-ort,
 * Staatsangehörigkeit, Wohnsitz; bei fehlendem Inlandswohnsitz Art und Nummer des amtlichen Lichtbildausweises),
 * Art und Umfang des wirtschaftlichen Interesses, oberste Rechtsträger, Treuhandschaft, Erklärung.
 */
const WIEREG_FORM: FormSchema = {
  id: "wiereg-meldung",
  dutyId: "wiereg-meldung",
  title: "Meldung an das Register der wirtschaftlichen Eigentümer (WiEReG)",
  authority: "BMF – Register der wirtschaftlichen Eigentümer (über USP)",
  sections: [
    {
      id: "rechtstraeger",
      title: "Rechtsträger",
      fields: [
        { key: "rt_name", label: "Name des Rechtsträgers", type: "text", required: true },
        { key: "rt_stammzahl", label: "Stammzahl (Firmenbuchnummer)", type: "text", required: true, help: "z. B. FN 123456 a" },
        { key: "rt_rechtsform", label: "Rechtsform", type: "select", required: true, options: ["GmbH", "FlexCo", "AG", "OG", "KG", "Privatstiftung", "Verein", "Sonstige"] },
        { key: "rt_sitz", label: "Sitz", type: "text", required: true },
        { key: "rt_anschrift", label: "Geschäftsanschrift", type: "text", required: true },
      ],
    },
    {
      id: "meldungsart",
      title: "Meldungsart",
      fields: [
        {
          key: "meldungsart",
          label: "Art der Meldung",
          type: "select",
          required: true,
          options: ["Erstmeldung", "Änderungsmeldung", "Jährliche Bestätigung (keine Änderung)"],
          help: "Änderungen sind binnen 4 Wochen ab Kenntnis zu melden (§ 5 Abs. 1 WiEReG).",
        },
        { key: "aenderung_stichtag", label: "Datum der Änderung", type: "date", help: "z. B. Datum des Abtretungsvertrags" },
        { key: "aenderung_beschreibung", label: "Beschreibung der Änderung", type: "textarea" },
        { key: "befreiung_6", label: "Befreiung nach § 6 WiEReG liegt vor", type: "checkbox", help: "z. B. GmbH/FlexCo, deren Gesellschafter ausschließlich natürliche Personen sind" },
      ],
    },
    {
      id: "meldepflichtiger",
      title: "Meldepflichtiger / Parteienvertreter",
      fields: [
        { key: "melder_art", label: "Meldung erfolgt durch", type: "select", required: true, options: ["Rechtsträger (vertretungsbefugtes Organ)", "Parteienvertreter (Rechtsanwalt, Notar, Steuerberater, Wirtschaftsprüfer)"] },
        { key: "melder_name", label: "Name", type: "text", required: true },
        { key: "melder_funktion", label: "Funktion", type: "text", required: true },
        { key: "melder_email", label: "E-Mail für Rückfragen", type: "text", required: true },
        { key: "compliance_package", label: "Compliance-Package übermitteln (§ 5a WiEReG)", type: "checkbox", help: "Dokumente zur Eigentümerstruktur für Verpflichtete (z. B. Banken) hinterlegen" },
      ],
    },
    {
      id: "eigentuemer",
      title: "Wirtschaftliche Eigentümer",
      repeatable: true,
      fields: [
        { key: "vorname", label: "Vorname", type: "text", required: true },
        { key: "nachname", label: "Nachname", type: "text", required: true },
        { key: "geburtsdatum", label: "Geburtsdatum", type: "date", required: true },
        { key: "geburtsort", label: "Geburtsort", type: "text", required: true },
        { key: "staatsangehoerigkeit", label: "Staatsangehörigkeit", type: "text", required: true },
        { key: "wohnsitzland", label: "Wohnsitz (Land)", type: "text", required: true },
        { key: "ausweis_art", label: "Art des amtlichen Lichtbildausweises", type: "select", options: ["Reisepass", "Personalausweis", "entfällt (Hauptwohnsitz in Österreich)"], help: "Nur erforderlich, wenn kein Wohnsitz im Inland" },
        { key: "ausweis_nummer", label: "Ausweisnummer", type: "text" },
        { key: "art", label: "Art des wirtschaftlichen Eigentums", type: "select", required: true, options: ["direkt", "indirekt"] },
        { key: "anteil", label: "Anteil (Kapital/Stimmrechte)", type: "percent", required: true, help: "Wirtschaftlicher Eigentümer ist, wer mehr als 25 % hält oder kontrolliert (§ 2 WiEReG)" },
        {
          key: "kontrollart",
          label: "Art der Kontrolle",
          type: "select",
          required: true,
          options: [
            "Beteiligung (Kapital und Stimmrechte)",
            "Kontrolle über obersten Rechtsträger",
            "Kontrolle auf sonstige Weise",
            "Begünstigter/Stifter/Vorstand (Privatstiftung)",
            "Treugeber",
            "Angehöriger der obersten Führungsebene (subsidiär)",
          ],
        },
        { key: "oberster_rechtstraeger", label: "Über obersten Rechtsträger", type: "text", help: "Nur bei indirektem wirtschaftlichem Eigentum" },
        { key: "treuhand", label: "Anteile werden treuhändig gehalten", type: "checkbox" },
      ],
    },
    {
      id: "oberste_rechtstraeger",
      title: "Oberste Rechtsträger",
      repeatable: true,
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "registernummer", label: "Stammzahl / Registernummer", type: "text", required: true },
        { key: "sitzland", label: "Sitzstaat", type: "text", required: true },
        { key: "anteil", label: "Beteiligung am meldenden Rechtsträger", type: "percent", required: true },
        { key: "kontrolliert_durch", label: "Kontrolliert durch", type: "text" },
      ],
    },
    {
      id: "erklaerung",
      title: "Erklärung",
      fields: [
        { key: "erkl_sorgfalt", label: "Die Identität der wirtschaftlichen Eigentümer wurde mit angemessener Sorgfalt festgestellt und überprüft (§ 3 WiEReG).", type: "checkbox", required: true },
        { key: "erkl_richtig", label: "Ich bestätige die Richtigkeit und Vollständigkeit der Angaben.", type: "checkbox", required: true },
        { key: "erkl_datum", label: "Datum", type: "date", required: true },
      ],
    },
  ],
};

/** Offenlegung des Jahresabschlusses beim Firmenbuch (§§ 277 ff UGB), elektronische Einreichung. */
const JAHRESABSCHLUSS_FORM: FormSchema = {
  id: "jahresabschluss-offenlegung",
  dutyId: "jahresabschluss-offenlegung",
  title: "Offenlegung des Jahresabschlusses beim Firmenbuch",
  authority: "Firmenbuchgericht (Justiz) – elektronische Einreichung",
  sections: [
    {
      id: "gesellschaft",
      title: "Gesellschaft",
      fields: [
        { key: "fn", label: "Firmenbuchnummer", type: "text", required: true },
        { key: "firma", label: "Firma", type: "text", required: true },
        { key: "rechtsform", label: "Rechtsform", type: "text", required: true },
        { key: "gericht", label: "Firmenbuchgericht", type: "text", required: true },
      ],
    },
    {
      id: "geschaeftsjahr",
      title: "Geschäftsjahr",
      fields: [
        { key: "gj_beginn", label: "Beginn des Geschäftsjahres", type: "date", required: true },
        { key: "gj_ende", label: "Bilanzstichtag", type: "date", required: true },
        { key: "frist", label: "Offenlegungsfrist (9 Monate nach Bilanzstichtag)", type: "date", help: "§ 277 Abs. 1 UGB" },
      ],
    },
    {
      id: "groessenklasse",
      title: "Größenklasse (§ 221 UGB)",
      fields: [
        { key: "groessenklasse", label: "Größenklasse", type: "select", required: true, options: ["Kleinstkapitalgesellschaft", "kleine Gesellschaft", "mittelgroße Gesellschaft", "große Gesellschaft"] },
        { key: "bilanzsumme", label: "Bilanzsumme (EUR)", type: "number", required: true },
        { key: "umsatz", label: "Umsatzerlöse (EUR)", type: "number", required: true },
        { key: "arbeitnehmer", label: "Durchschnittliche Zahl der Arbeitnehmer", type: "number", required: true },
      ],
    },
    {
      id: "unterlagen",
      title: "Unterlagen",
      fields: [
        { key: "u_bilanz", label: "Bilanz", type: "checkbox", required: true },
        { key: "u_guv", label: "Gewinn- und Verlustrechnung", type: "checkbox", help: "Kleine GmbH: nur Bilanz und Anhang offenzulegen (§ 278 UGB)" },
        { key: "u_anhang", label: "Anhang", type: "checkbox", required: true },
        { key: "u_lagebericht", label: "Lagebericht", type: "checkbox", help: "Ab mittelgroßer Gesellschaft" },
        { key: "u_bestaetigungsvermerk", label: "Bestätigungsvermerk des Abschlussprüfers", type: "checkbox", help: "Bei prüfpflichtigen Gesellschaften" },
        { key: "u_ergebnisverwendung", label: "Beschluss über die Ergebnisverwendung", type: "checkbox" },
        { key: "u_aufsichtsrat", label: "Bericht des Aufsichtsrats", type: "checkbox" },
      ],
    },
    {
      id: "erklaerung",
      title: "Erklärung",
      fields: [
        { key: "erkl_groesse", label: "Die Geschäftsführung erklärt, dass die angegebene Größenklasse zutrifft (§ 277 Abs. 4 UGB).", type: "checkbox", required: true },
        { key: "erkl_einreicher", label: "Einreichende Person", type: "text", required: true },
        { key: "erkl_datum", label: "Datum", type: "date", required: true },
      ],
    },
  ],
};

export const FORMS: FormSchema[] = [WIEREG_FORM, JAHRESABSCHLUSS_FORM];

export function getForm(id: string): FormSchema | undefined {
  return FORMS.find((f) => f.id === id);
}

// ---------------------------------------------------------------------------------------------
// Vorbefüllung (Once-only)
// ---------------------------------------------------------------------------------------------

const fv = (value: FieldValue["value"], source?: string, confidence?: number): FieldValue =>
  source === undefined ? { value } : { value, source, confidence };

const UNKNOWN = (hint = "nicht in Registern vorhanden"): FieldValue => ({ value: null, source: hint, confidence: 0 });

const splitName = (full: string) => {
  const parts = full.replace(/^(Dr\.|Mag\.|Ing\.|DI)\s+/g, "").trim().split(/\s+/);
  return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
};

const findRegisterOwner = (owners: WiEReGOwner[], name: string, birthDate?: string) =>
  owners.find(
    (o) => normalizeName(`${o.firstName} ${o.lastName}`) === normalizeName(name) && (!birthDate || o.birthDate === birthDate),
  );

type DerivedOwner = {
  name: string;
  birthDate?: string;
  art: "direkt" | "indirekt";
  anteil: number | null;
  anteilSource: string;
  anteilConfidence: number;
  kontrollart: string;
  via?: string;
  treuhand: boolean;
  fromRegisterOwner?: WiEReGOwner;
};

/** Leitet wirtschaftliche Eigentümer nach § 2 WiEReG aus Firmenbuch (inkl. Beteiligungsgesellschaften) ab. */
function deriveOwners(companyId: string) {
  const company = getCompany(companyId);
  const fb = lookupFirmenbuchByCompany(companyId);
  const reg = lookupWiEReG(companyId);
  const owners: DerivedOwner[] = [];
  const topEntities: { name: string; regNr: string; country: string; anteil: number; controlledBy: string; source: string }[] = [];
  if (!company || !fb) return { owners, topEntities };

  const pending = fb.pendingApplications ?? [];
  const shareConf = pending.length ? 0.6 : 0.95;
  const shareSrc = pending.length ? "Firmenbuch (Stand vor offenem Antrag)" : "Firmenbuch";

  for (const sh of fb.shareholders) {
    const cs: Shareholder | undefined = company.shareholders.find((s) => s.name === sh.name);
    const treuhand = /treuh|nominee/i.test(`${sh.note ?? ""} ${cs?.controlNote ?? ""}`);
    if (sh.kind === "natürliche Person") {
      if (sh.sharePct > 25) {
        owners.push({
          name: sh.name, birthDate: sh.birthDate, art: "direkt", anteil: sh.sharePct, anteilSource: shareSrc, anteilConfidence: shareConf,
          kontrollart: "Beteiligung (Kapital und Stimmrechte)", treuhand,
        });
      }
      continue;
    }
    if (sh.sharePct <= 25 && !treuhand) continue;
    const sub = sh.firmenbuchNr ? lookupFirmenbuch(sh.firmenbuchNr) : undefined;
    const controllers = (sub?.shareholders ?? []).filter((s) => s.kind === "natürliche Person" && s.sharePct > 50);
    if (controllers.length) {
      for (const c of controllers) {
        owners.push({
          name: c.name, birthDate: c.birthDate, art: "indirekt", anteil: sh.sharePct, anteilSource: shareSrc, anteilConfidence: shareConf,
          kontrollart: "Kontrolle über obersten Rechtsträger", via: sh.name, treuhand,
        });
      }
      topEntities.push({
        name: sh.name, regNr: sh.firmenbuchNr ?? "", country: sub?.foreign ? "Ausland" : "Österreich", anteil: sh.sharePct,
        controlledBy: controllers.map((c) => `${c.name} (${c.sharePct} %)`).join(", "), source: "Firmenbuch",
      });
    } else {
      // Keine kontrollierende natürliche Person im Firmenbuch (Privatstiftung, ausländische/Nominee-Struktur, Streubesitz)
      // → letzte Meldung im WiEReG-Register als Ausgangspunkt (geringere Konfidenz).
      const regOwners = (reg?.owners ?? []).filter((o) => o.viaEntity && normalizeName(o.viaEntity) === normalizeName(sh.name));
      for (const o of regOwners) {
        owners.push({
          name: `${o.firstName} ${o.lastName}`, birthDate: o.birthDate, art: "indirekt", anteil: o.sharePct,
          anteilSource: "WiEReG-Register (letzte Meldung)", anteilConfidence: 0.5, kontrollart: mapControl(o.controlType),
          via: sh.name, treuhand, fromRegisterOwner: o,
        });
      }
      const country = sub?.foreign || /^HE /.test(sh.firmenbuchNr ?? "") ? countryName(cs?.residence ?? "CY") : "Österreich";
      topEntities.push({
        name: sh.name, regNr: sh.firmenbuchNr ?? "", country, anteil: sh.sharePct,
        controlledBy: regOwners.length ? regOwners.map((o) => `${o.firstName} ${o.lastName} (laut WiEReG-Register)`).join(", ") : "",
        source: sub ? "Firmenbuch" : "Firmenbuch (Gesellschafterliste)",
      });
    }
  }

  // Offene Firmenbuchanträge (z. B. Anteilsabtretung): betroffene Gesellschafter aufnehmen, Anteil offen lassen.
  for (const p of pending) {
    for (const sh of fb.shareholders) {
      if (sh.kind !== "natürliche Person" || owners.some((o) => o.name === sh.name)) continue;
      if (p.subject.includes(`→ ${sh.name}`)) {
        owners.push({
          name: sh.name, birthDate: sh.birthDate, art: "direkt", anteil: null,
          anteilSource: `offen – Abtretung laut Firmenbuchantrag vom ${p.filedAt}, Vertrag nicht im Register`, anteilConfidence: 0,
          kontrollart: "Beteiligung (Kapital und Stimmrechte)", treuhand: false,
        });
      }
    }
  }
  return { owners, topEntities };
}

function mapControl(t: string): string {
  if (/stift|begünstig|vorstand/i.test(t)) return "Begünstigter/Stifter/Vorstand (Privatstiftung)";
  if (/oberst/i.test(t)) return "Kontrolle über obersten Rechtsträger";
  return "Beteiligung (Kapital und Stimmrechte)";
}

function ownerRow(o: DerivedOwner, companyId: string): Record<string, FieldValue> {
  const company = getCompany(companyId);
  const reg = lookupWiEReG(companyId);
  const zmr = lookupZmr(o.name, o.birthDate);
  const regOwner = o.fromRegisterOwner ?? findRegisterOwner(reg?.owners ?? [], o.name, o.birthDate);
  const cs = company?.shareholders.find((s) => s.name === o.name);
  const { first, last } = splitName(o.name);
  const personSrc = o.fromRegisterOwner ? "WiEReG-Register (letzte Meldung)" : "Firmenbuch";
  const personConf = o.fromRegisterOwner ? 0.5 : 0.98;

  const nationality: FieldValue = zmr
    ? fv(zmr.nationality, "ZMR", 0.98)
    : regOwner
      ? fv(regOwner.nationality, "WiEReG-Register (letzte Meldung)", 0.6)
      : UNKNOWN("nicht bekannt – kein ZMR-Eintrag (Wohnsitz im Ausland)");
  const birthPlace: FieldValue = zmr
    ? fv(zmr.birthPlace, "ZMR", 0.98)
    : regOwner && regOwner.birthPlace && regOwner.birthPlace !== "unbekannt"
      ? fv(regOwner.birthPlace, "WiEReG-Register (letzte Meldung)", 0.6)
      : UNKNOWN("nicht bekannt – kein ZMR-Eintrag");
  const residence: FieldValue = zmr
    ? fv("Österreich", "ZMR", 0.98)
    : regOwner
      ? fv(countryName(regOwner.residenceCountry), "WiEReG-Register (letzte Meldung)", 0.6)
      : cs?.residence
        ? fv(countryName(cs.residence), "Firmenbuch (Zustellanschrift)", 0.7)
        : UNKNOWN();
  const domestic = residence.value === "Österreich";

  return {
    vorname: fv(first, personSrc, personConf),
    nachname: fv(last, personSrc, personConf),
    geburtsdatum: o.birthDate ? fv(o.birthDate, personSrc, personConf) : UNKNOWN(),
    geburtsort: birthPlace,
    staatsangehoerigkeit: nationality,
    wohnsitzland: residence,
    ausweis_art: domestic ? fv("entfällt (Hauptwohnsitz in Österreich)", "ZMR", 0.98) : UNKNOWN("erforderlich – kein Wohnsitz im Inland"),
    ausweis_nummer: domestic ? fv("", "ZMR", 0.98) : UNKNOWN("erforderlich – kein Wohnsitz im Inland"),
    art: fv(o.art, o.fromRegisterOwner ? "WiEReG-Register (letzte Meldung)" : "Firmenbuch (abgeleitet nach § 2 WiEReG)", o.fromRegisterOwner ? 0.5 : 0.9),
    anteil: o.anteil === null ? UNKNOWN(o.anteilSource) : fv(o.anteil, o.anteilSource, o.anteilConfidence),
    kontrollart: fv(o.kontrollart, "Firmenbuch (abgeleitet nach § 2 WiEReG)", o.fromRegisterOwner ? 0.5 : 0.9),
    oberster_rechtstraeger: o.via ? fv(o.via, "Firmenbuch", 0.95) : fv("", "Firmenbuch", 0.95),
    treuhand: fv(o.treuhand, "Firmenbuch (Urkundensammlung)", o.treuhand ? 0.8 : 0.7),
  };
}

function prefillWiEReG(companyId: string): FormData {
  const company = getCompany(companyId);
  const fb = lookupFirmenbuchByCompany(companyId);
  const reg = lookupWiEReG(companyId);
  if (!company) return {};
  const { owners, topEntities } = deriveOwners(companyId);
  const pending = fb?.pendingApplications ?? [];
  const exempt =
    (company.legalForm === "GmbH" || company.legalForm === "FlexCo") &&
    company.shareholders.every((s) => s.kind === "natürliche Person" && !s.controlNote);

  let meldungsart: FieldValue;
  const trustMismatch = !!reg && !reg.trustDeclared && owners.some((o) => o.treuhand);
  if (!reg) meldungsart = fv("Erstmeldung", "WiEReG-Register (kein Eintrag)", 0.9);
  else if (pending.length) meldungsart = fv("Änderungsmeldung", `Firmenbuch (offener Antrag vom ${pending[0].filedAt})`, 0.7);
  else if (trustMismatch) meldungsart = fv("Änderungsmeldung", "Firmenbuch (Urkundensammlung: Treuhand) vs. WiEReG-Register", 0.6);
  else meldungsart = fv("Jährliche Bestätigung (keine Änderung)", "WiEReG-Register", 0.6);

  const gf = company.managingDirectors[0];
  const data: FormData = {
    rt_name: fv(company.name, "Firmenbuch", 1),
    rt_stammzahl: fv(company.firmenbuchNr, "Firmenbuch", 1),
    rt_rechtsform: fv(company.legalForm, "Firmenbuch", 1),
    rt_sitz: fv(company.seat, "Firmenbuch", 1),
    rt_anschrift: fv(company.address, "Firmenbuch", 1),
    meldungsart,
    aenderung_stichtag: pending.length ? UNKNOWN("Datum des Vertrags nicht im Register – Dokument erforderlich") : fv(null),
    aenderung_beschreibung: pending.length ? fv(pending[0].subject, "Firmenbuch (offener Antrag)", 0.7) : fv(null),
    befreiung_6: fv(exempt, "Firmenbuch (Gesellschafterstruktur)", 0.9),
    melder_art: fv("Rechtsträger (vertretungsbefugtes Organ)", "Firmenbuch", 0.8),
    melder_name: gf ? fv(gf.name, "Firmenbuch", 0.95) : UNKNOWN(),
    melder_funktion: fv(company.legalForm === "AG" ? "Vorstand" : "Geschäftsführung", "Firmenbuch", 0.95),
    melder_email: UNKNOWN("bitte angeben"),
    compliance_package: fv(false),
    eigentuemer: owners.map((o) => ownerRow(o, companyId)),
    oberste_rechtstraeger: topEntities.map((t) => ({
      name: fv(t.name, t.source, 0.98),
      registernummer: fv(t.regNr, t.source, 0.98),
      sitzland: fv(t.country, t.source, 0.9),
      anteil: fv(t.anteil, pending.length ? "Firmenbuch (Stand vor offenem Antrag)" : t.source, pending.length ? 0.6 : 0.95),
      kontrolliert_durch: t.controlledBy ? fv(t.controlledBy, t.source, 0.8) : UNKNOWN("Kontrolle nicht aus Registern ableitbar"),
    })),
    erkl_sorgfalt: fv(false),
    erkl_richtig: fv(false),
    erkl_datum: fv(null),
  };
  return data;
}

const SIZE_LABEL = {
  Kleinst: "Kleinstkapitalgesellschaft",
  klein: "kleine Gesellschaft",
  mittelgroß: "mittelgroße Gesellschaft",
  groß: "große Gesellschaft",
} as const;

function prefillJahresabschluss(companyId: string): FormData {
  const company = getCompany(companyId);
  if (!company) return {};
  const fb = lookupFirmenbuchByCompany(companyId);
  // Offenzulegen ist der nächste Abschluss (Geschäftsjahr 2026, Stichtag 31.12.2026); Kennzahlen = Vorjahreswerte als Ausgangspunkt.
  const [mm, dd] = company.fiscalYearEnd.split("-");
  const year = 2026;
  const end = `${year}-${mm}-${dd}`;
  // Bilanzstichtag = Monatsende angenommen → Frist = Ende des 9. Folgemonats.
  const deadline = new Date(Date.UTC(year, Number(mm) + 9, 0));
  const sc = sizeClass(company);
  const atLeastMedium = sc === "mittelgroß" || sc === "groß";
  const prior = "Firmenbuch (Jahresabschluss Vorjahr) – bitte aktualisieren";
  return {
    fn: fv(company.firmenbuchNr, "Firmenbuch", 1),
    firma: fv(company.name, "Firmenbuch", 1),
    rechtsform: fv(company.legalForm, "Firmenbuch", 1),
    gericht: fb ? fv(fb.court, "Firmenbuch", 1) : UNKNOWN(),
    gj_beginn: fv(`${year}-01-01`, "Firmenbuch (Bilanzstichtag)", 0.95),
    gj_ende: fv(end, "Firmenbuch (Bilanzstichtag)", 0.95),
    frist: fv(deadline.toISOString().slice(0, 10), "berechnet (§ 277 Abs. 1 UGB)", 0.95),
    groessenklasse: fv(SIZE_LABEL[sc], "berechnet nach § 221 UGB aus Vorjahreswerten", 0.8),
    bilanzsumme: fv(company.balanceSheetEUR, prior, 0.5),
    umsatz: fv(company.revenueEUR, "Finanzamt (Umsatzsteuer Vorjahr) – bitte aktualisieren", 0.5),
    arbeitnehmer: fv(company.employees, "ÖGK (Beschäftigtenstand)", 0.8),
    u_bilanz: fv(true, "Pflichtunterlage", 1),
    u_guv: fv(atLeastMedium, "abgeleitet aus Größenklasse", 0.9),
    u_anhang: fv(true, "Pflichtunterlage", 1),
    u_lagebericht: fv(atLeastMedium, "abgeleitet aus Größenklasse", 0.9),
    u_bestaetigungsvermerk: fv(atLeastMedium || company.legalForm === "AG", "abgeleitet aus Größenklasse (Prüfpflicht § 268 UGB)", 0.85),
    u_ergebnisverwendung: fv(true, "üblich", 0.7),
    u_aufsichtsrat: fv(company.legalForm === "AG", "abgeleitet aus Rechtsform", 0.8),
    erkl_groesse: fv(false),
    erkl_einreicher: company.managingDirectors[0] ? fv(company.managingDirectors[0].name, "Firmenbuch", 0.9) : UNKNOWN(),
    erkl_datum: fv(null),
  };
}

/** Deterministische Vorbefüllung aus den (Mock-)Registern mit Herkunft und Konfidenz – Basis, bevor das LLM Dokumentwerte ergänzt. */
export function prefillFromRegisters(formId: string, companyId: string): FormData {
  switch (formId) {
    case "wiereg-meldung":
      return prefillWiEReG(companyId);
    case "jahresabschluss-offenlegung":
      return prefillJahresabschluss(companyId);
    default:
      return {};
  }
}

/** Listet Pflichtfelder ohne Wert (inkl. wiederholbarer Sektionen) – nützlich für den Chat-Agenten („Was fehlt noch?“). */
export function missingFields(formId: string, data: FormData): { section: string; field: string; label: string; index?: number }[] {
  const form = getForm(formId);
  if (!form) return [];
  const out: { section: string; field: string; label: string; index?: number }[] = [];
  const empty = (v?: FieldValue) => !v || v.value === null || v.value === "";
  for (const s of form.sections) {
    if (s.repeatable) {
      const rows = (data[s.id] as Record<string, FieldValue>[] | undefined) ?? [];
      rows.forEach((row, i) => {
        for (const f of s.fields) {
          if (f.key === "ausweis_nummer" && row.ausweis_art?.value === "entfällt (Hauptwohnsitz in Österreich)") continue;
          if ((f.required || f.key.startsWith("ausweis")) && empty(row[f.key])) out.push({ section: s.id, field: f.key, label: f.label, index: i });
        }
      });
    } else {
      for (const f of s.fields) {
        if (f.required && f.type !== "checkbox" && empty(data[f.key] as FieldValue | undefined)) out.push({ section: s.id, field: f.key, label: f.label });
      }
    }
  }
  return out;
}
