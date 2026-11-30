// Mock-Daten für Demo – historische Einreichungen, damit die Behörden-Queue „lebt“.
// Konsistent mit companies.ts / registers.ts. Personen und Bearbeiter:innen frei erfunden.
import type { FieldValue, FormData, Submission } from "@/lib/types";

const REVIEW_MODEL = "gpt-6.1-sol (Azure OpenAI)";

const reg = (value: FieldValue["value"], source = "Firmenbuch", confidence = 1): FieldValue => ({ value, source, confidence });
const inp = (value: FieldValue["value"]): FieldValue => ({ value, source: "Eingabe", confidence: 1 });

// ---------------------------------------------------------------------------------------------
// Payloads
// ---------------------------------------------------------------------------------------------

const ALPENHOLZ_WE_2025: FormData = {
  rt_name: reg("Alpenholz Möbel GmbH"),
  rt_stammzahl: reg("FN 287413 g"),
  rt_rechtsform: reg("GmbH"),
  rt_sitz: reg("Graz"),
  rt_anschrift: reg("Puchstraße 112, 8020 Graz"),
  meldungsart: inp("Jährliche Bestätigung (keine Änderung)"),
  aenderung_stichtag: inp(null),
  aenderung_beschreibung: inp(null),
  befreiung_6: reg(false, "Firmenbuch (Gesellschafterstruktur)", 0.9),
  melder_art: inp("Rechtsträger (vertretungsbefugtes Organ)"),
  melder_name: reg("Maria Steiner"),
  melder_funktion: reg("Geschäftsführung"),
  melder_email: inp("m.steiner@alpenholz-moebel.at"),
  compliance_package: inp(false),
  eigentuemer: [
    {
      vorname: reg("Maria"), nachname: reg("Steiner"), geburtsdatum: reg("1979-06-21"), geburtsort: reg("Graz", "ZMR"),
      staatsangehoerigkeit: reg("Österreich", "ZMR"), wohnsitzland: reg("Österreich", "ZMR"),
      ausweis_art: reg("entfällt (Hauptwohnsitz in Österreich)", "ZMR"), ausweis_nummer: reg("", "ZMR"),
      art: inp("direkt"), anteil: reg(40), kontrollart: inp("Beteiligung (Kapital und Stimmrechte)"),
      oberster_rechtstraeger: inp(""), treuhand: inp(false),
    },
    {
      vorname: reg("Josef"), nachname: reg("Steiner"), geburtsdatum: reg("1951-09-02"), geburtsort: reg("Leoben", "ZMR"),
      staatsangehoerigkeit: reg("Österreich", "ZMR"), wohnsitzland: reg("Österreich", "ZMR"),
      ausweis_art: reg("entfällt (Hauptwohnsitz in Österreich)", "ZMR"), ausweis_nummer: reg("", "ZMR"),
      art: inp("indirekt"), anteil: reg(35), kontrollart: inp("Kontrolle über obersten Rechtsträger"),
      oberster_rechtstraeger: reg("Steiner Beteiligungs GmbH"), treuhand: inp(false),
    },
  ],
  oberste_rechtstraeger: [
    {
      name: reg("Steiner Beteiligungs GmbH"), registernummer: reg("FN 401118 m"), sitzland: reg("Österreich"),
      anteil: reg(35), kontrolliert_durch: reg("Josef Steiner (60 %)"),
    },
  ],
  erkl_sorgfalt: inp(true),
  erkl_richtig: inp(true),
  erkl_datum: inp("2025-11-18"),
};

const ALPENHOLZ_JA_2025: FormData = {
  fn: reg("FN 287413 g"),
  firma: reg("Alpenholz Möbel GmbH"),
  rechtsform: reg("GmbH"),
  gericht: reg("Landesgericht für ZRS Graz"),
  gj_beginn: reg("2025-01-01"),
  gj_ende: reg("2025-12-31"),
  frist: reg("2026-09-30", "berechnet (§ 277 Abs. 1 UGB)"),
  groessenklasse: inp("mittelgroße Gesellschaft"),
  bilanzsumme: inp(8_900_000),
  umsatz: inp(14_200_000),
  arbeitnehmer: inp(85),
  u_bilanz: inp(true), u_guv: inp(true), u_anhang: inp(true), u_lagebericht: inp(true),
  u_bestaetigungsvermerk: inp(true), u_ergebnisverwendung: inp(true), u_aufsichtsrat: inp(false),
  erkl_groesse: inp(true),
  erkl_einreicher: reg("Maria Steiner"),
  erkl_datum: inp("2026-09-25"),
};

const TRAUN_WE: FormData = {
  rt_name: reg("Traunviertler Maschinenbau AG"),
  rt_stammzahl: reg("FN 102938 s"),
  rt_rechtsform: reg("AG"),
  rt_sitz: reg("Steyr"),
  rt_anschrift: reg("Ennser Straße 45, 4400 Steyr"),
  meldungsart: inp("Änderungsmeldung"),
  aenderung_stichtag: reg("2026-10-20"),
  aenderung_beschreibung: inp("Wechsel im Vorsitz des Stiftungsvorstands der Huemer Privatstiftung (Dr. Brigitte Aigner → Dr. Helmut Kastner)."),
  befreiung_6: reg(false, "Firmenbuch (Gesellschafterstruktur)", 0.9),
  melder_art: inp("Parteienvertreter (Rechtsanwalt, Notar, Steuerberater, Wirtschaftsprüfer)"),
  melder_name: inp("Kanzlei Berger & Partner Steuerberatung GmbH"),
  melder_funktion: inp("Parteienvertreter"),
  melder_email: inp("wiereg@berger-partner.at"),
  compliance_package: inp(true),
  eigentuemer: [
    {
      vorname: reg("Claudia", "WiEReG-Register", 0.9), nachname: reg("Huemer", "WiEReG-Register", 0.9), geburtsdatum: reg("1971-02-09", "ZMR"),
      geburtsort: reg("Steyr", "ZMR"), staatsangehoerigkeit: reg("Österreich", "ZMR"), wohnsitzland: reg("Österreich", "ZMR"),
      ausweis_art: reg("entfällt (Hauptwohnsitz in Österreich)", "ZMR"), ausweis_nummer: reg("", "ZMR"),
      art: inp("indirekt"), anteil: reg(58), kontrollart: inp("Begünstigter/Stifter/Vorstand (Privatstiftung)"),
      oberster_rechtstraeger: reg("Huemer Privatstiftung"), treuhand: inp(false),
    },
    {
      vorname: reg("Helmut"), nachname: reg("Kastner"), geburtsdatum: reg("1958-03-22", "ZMR"),
      geburtsort: reg("Linz", "ZMR"), staatsangehoerigkeit: reg("Österreich", "ZMR"), wohnsitzland: reg("Österreich", "ZMR"),
      ausweis_art: reg("entfällt (Hauptwohnsitz in Österreich)", "ZMR"), ausweis_nummer: reg("", "ZMR"),
      art: inp("indirekt"), anteil: reg(58), kontrollart: inp("Begünstigter/Stifter/Vorstand (Privatstiftung)"),
      oberster_rechtstraeger: reg("Huemer Privatstiftung"), treuhand: inp(false),
    },
  ],
  oberste_rechtstraeger: [
    {
      name: reg("Huemer Privatstiftung"), registernummer: reg("FN 189456 p"), sitzland: reg("Österreich"),
      anteil: reg(58), kontrolliert_durch: inp("Stiftungsvorstand / Begünstigte"),
    },
  ],
  erkl_sorgfalt: inp(true),
  erkl_richtig: inp(true),
  erkl_datum: inp("2026-11-03"),
};

const GIPFEL_JA_2025: FormData = {
  fn: reg("FN 612904 b"),
  firma: reg("GipfelCode FlexCo"),
  rechtsform: reg("FlexCo"),
  gericht: reg("Landesgericht Innsbruck"),
  gj_beginn: reg("2025-01-01"),
  gj_ende: reg("2025-12-31"),
  frist: reg("2026-09-30", "berechnet (§ 277 Abs. 1 UGB)"),
  groessenklasse: inp("Kleinstkapitalgesellschaft"),
  bilanzsumme: inp(980_000),
  umsatz: inp(1_450_000),
  arbeitnehmer: inp(12),
  u_bilanz: inp(true), u_guv: inp(false), u_anhang: inp(true), u_lagebericht: inp(false),
  u_bestaetigungsvermerk: inp(false), u_ergebnisverwendung: inp(true), u_aufsichtsrat: inp(false),
  erkl_groesse: inp(true),
  erkl_einreicher: reg("Lena Mair"),
  erkl_datum: inp("2026-11-09"),
};

const DONAU_WE: FormData = {
  rt_name: reg("Donau Handels GmbH"),
  rt_stammzahl: reg("FN 598771 t"),
  rt_rechtsform: reg("GmbH"),
  rt_sitz: reg("Wien"),
  rt_anschrift: inp("Handelskai 94, 1200 Wien"), // weicht vom Firmenbuch ab (Sitzverlegung 10/2026)
  meldungsart: inp("Änderungsmeldung"),
  aenderung_stichtag: inp("2026-10-02"),
  aenderung_beschreibung: inp("Wechsel der Geschäftsführung. Wirtschaftlicher Eigentümer unverändert."),
  befreiung_6: inp(false),
  melder_art: inp("Rechtsträger (vertretungsbefugtes Organ)"),
  melder_name: reg("Viktor Lang"),
  melder_funktion: reg("Geschäftsführung"),
  melder_email: inp("office@donau-handels.at"),
  compliance_package: inp(false),
  eigentuemer: [
    {
      vorname: inp("Andreas"), nachname: inp("Kessler"), geburtsdatum: inp("1971-04-08"), geburtsort: inp(null),
      staatsangehoerigkeit: inp("Zypern"), wohnsitzland: inp("Zypern"),
      ausweis_art: inp(null), ausweis_nummer: inp(null),
      art: inp("indirekt"), anteil: inp(100), kontrollart: inp("Kontrolle über obersten Rechtsträger"),
      oberster_rechtstraeger: inp("Meridian Holdings Ltd"), treuhand: inp(false),
    },
  ],
  oberste_rechtstraeger: [
    {
      name: inp("Meridian Holdings Ltd"), registernummer: inp("HE 412837"), sitzland: inp("Zypern"),
      anteil: inp(100), kontrolliert_durch: inp("Andreas Kessler"),
    },
  ],
  erkl_sorgfalt: inp(true),
  erkl_richtig: inp(true),
  erkl_datum: inp("2026-11-12"),
};

const GIPFEL_WE: FormData = {
  rt_name: reg("GipfelCode FlexCo"),
  rt_stammzahl: reg("FN 612904 b"),
  rt_rechtsform: reg("FlexCo"),
  rt_sitz: reg("Innsbruck"),
  rt_anschrift: reg("Grabenweg 68, 6020 Innsbruck"),
  meldungsart: inp("Änderungsmeldung"),
  aenderung_stichtag: inp("2026-11-10"),
  aenderung_beschreibung: inp("Freiwillige Meldung trotz Befreiung nach § 6 Abs. 2a WiEReG, um ein Compliance-Package für die Finanzierungsrunde (Bankprüfung) bereitzustellen."),
  befreiung_6: reg(true, "Firmenbuch (Gesellschafterstruktur)", 0.9),
  melder_art: inp("Rechtsträger (vertretungsbefugtes Organ)"),
  melder_name: reg("Lena Mair"),
  melder_funktion: reg("Geschäftsführung"),
  melder_email: inp("lena@gipfelcode.at"),
  compliance_package: inp(true),
  eigentuemer: [
    {
      vorname: reg("Lena"), nachname: reg("Mair"), geburtsdatum: reg("1993-08-14"), geburtsort: reg("Innsbruck", "ZMR"),
      staatsangehoerigkeit: reg("Österreich", "ZMR"), wohnsitzland: reg("Österreich", "ZMR"),
      ausweis_art: reg("entfällt (Hauptwohnsitz in Österreich)", "ZMR"), ausweis_nummer: reg("", "ZMR"),
      art: reg("direkt", "Firmenbuch", 0.9), anteil: reg(50), kontrollart: reg("Beteiligung (Kapital und Stimmrechte)", "Firmenbuch", 0.9),
      oberster_rechtstraeger: reg(""), treuhand: inp(false),
    },
    {
      vorname: reg("Jakob"), nachname: reg("Pichler"), geburtsdatum: reg("1991-01-27"), geburtsort: reg("Lienz", "ZMR"),
      staatsangehoerigkeit: reg("Österreich", "ZMR"), wohnsitzland: reg("Österreich", "ZMR"),
      ausweis_art: reg("entfällt (Hauptwohnsitz in Österreich)", "ZMR"), ausweis_nummer: reg("", "ZMR"),
      art: reg("direkt", "Firmenbuch", 0.9), anteil: reg(35), kontrollart: reg("Beteiligung (Kapital und Stimmrechte)", "Firmenbuch", 0.9),
      oberster_rechtstraeger: reg(""), treuhand: inp(false),
    },
  ],
  oberste_rechtstraeger: [],
  erkl_sorgfalt: inp(true),
  erkl_richtig: inp(true),
  erkl_datum: inp("2026-11-16"),
};

// ---------------------------------------------------------------------------------------------
// Einreichungen
// ---------------------------------------------------------------------------------------------

export const SEED_SUBMISSIONS: Submission[] = [
  {
    id: "WE-2025-000412",
    companyId: "alpenholz",
    dutyId: "wiereg-meldung",
    formId: "wiereg-meldung",
    data: ALPENHOLZ_WE_2025,
    status: "genehmigt",
    submittedAt: "2025-11-18T09:42:11+01:00",
    review: {
      verdict: "plausibel",
      riskScore: 6,
      summary: "Jährliche Bestätigung ohne Änderungen. Angaben stimmen mit Firmenbuch und ZMR überein; Beteiligungskette über Steiner Beteiligungs GmbH nachvollziehbar.",
      findings: [
        { severity: "info", field: "eigentuemer", message: "Thomas Steiner hält exakt 25 % und ist daher kein wirtschaftlicher Eigentümer (Schwelle: mehr als 25 %).", evidence: "Firmenbuch FN 287413 g; § 2 Z 1 lit. a WiEReG" },
      ],
      checkedAgainst: ["Firmenbuch", "WiEReG-Register", "ZMR", "Sanktions-/PEP-Liste"],
      model: REVIEW_MODEL,
      at: "2025-11-18T09:42:40+01:00",
    },
    decision: { by: "Mag. Sabine Hofer (BMF, Registerbehörde)", action: "genehmigen", comment: "Bestätigung übernommen.", at: "2025-11-18T14:05:00+01:00" },
    history: [
      { at: "2025-11-18T09:42:11+01:00", status: "eingereicht", note: "Über Pflichtberichtsagent eingereicht", actor: "Maria Steiner" },
      { at: "2025-11-18T09:42:40+01:00", status: "in_pruefung", note: "KI-Vorprüfung: plausibel (Risiko 6)", actor: "KI-Prüfassistent" },
      { at: "2025-11-18T14:05:00+01:00", status: "genehmigt", note: "Bestätigung übernommen.", actor: "Mag. Sabine Hofer" },
    ],
  },
  {
    id: "JA-2026-000101",
    companyId: "alpenholz",
    dutyId: "jahresabschluss-offenlegung",
    formId: "jahresabschluss-offenlegung",
    data: ALPENHOLZ_JA_2025,
    status: "genehmigt",
    submittedAt: "2026-09-25T16:20:03+02:00",
    review: {
      verdict: "plausibel",
      riskScore: 4,
      summary: "Fristgerecht eingereicht. Größenklasse „mittelgroß“ entspricht § 221 UGB (Umsatz 14,2 Mio. €, 85 AN); Bestätigungsvermerk und Lagebericht liegen bei.",
      findings: [],
      checkedAgainst: ["Firmenbuch", "Finanzamt", "ÖGK"],
      model: REVIEW_MODEL,
      at: "2026-09-25T16:20:31+02:00",
    },
    decision: { by: "Rpfl. Markus Leitner (LG für ZRS Graz)", action: "genehmigen", comment: "In die Urkundensammlung aufgenommen.", at: "2026-09-29T10:12:00+02:00" },
    history: [
      { at: "2026-09-25T16:20:03+02:00", status: "eingereicht", note: "Elektronisch eingereicht", actor: "Maria Steiner" },
      { at: "2026-09-25T16:20:31+02:00", status: "in_pruefung", note: "KI-Vorprüfung: plausibel (Risiko 4)", actor: "KI-Prüfassistent" },
      { at: "2026-09-29T10:12:00+02:00", status: "genehmigt", note: "In die Urkundensammlung aufgenommen.", actor: "Rpfl. Markus Leitner" },
    ],
  },
  {
    id: "WE-2026-000102",
    companyId: "traunmaschinen",
    dutyId: "wiereg-meldung",
    formId: "wiereg-meldung",
    data: TRAUN_WE,
    status: "genehmigt",
    submittedAt: "2026-11-03T11:05:47+01:00",
    review: {
      verdict: "plausibel",
      riskScore: 9,
      summary: "Änderung im Stiftungsvorstand der Huemer Privatstiftung fristgerecht gemeldet (Firmenbuch-Eintragung 27.10.2026). Begünstigte unverändert.",
      findings: [
        { severity: "info", field: "eigentuemer[1]", message: "Neuer Vorstandsvorsitzender Dr. Helmut Kastner stimmt mit Firmenbuch FN 189456 p überein.", evidence: "Firmenbuch FN 189456 p, Eintragung 27.10.2026" },
        { severity: "info", field: "compliance_package", message: "Compliance-Package hochgeladen (Stiftungsurkunde, Stiftungszusatzurkunde – Auszug).", evidence: "Upload Parteienvertreter" },
      ],
      checkedAgainst: ["Firmenbuch", "WiEReG-Register", "ZMR", "Sanktions-/PEP-Liste"],
      model: REVIEW_MODEL,
      at: "2026-11-03T11:06:20+01:00",
    },
    decision: { by: "Mag. Sabine Hofer (BMF, Registerbehörde)", action: "genehmigen", comment: "Keine Beanstandung.", at: "2026-11-04T09:30:00+01:00" },
    history: [
      { at: "2026-11-03T11:05:47+01:00", status: "eingereicht", note: "Eingereicht durch Parteienvertreter", actor: "Kanzlei Berger & Partner" },
      { at: "2026-11-03T11:06:20+01:00", status: "in_pruefung", note: "KI-Vorprüfung: plausibel (Risiko 9)", actor: "KI-Prüfassistent" },
      { at: "2026-11-04T09:30:00+01:00", status: "genehmigt", note: "Keine Beanstandung.", actor: "Mag. Sabine Hofer" },
    ],
  },
  {
    id: "JA-2026-000103",
    companyId: "gipfelcode",
    dutyId: "jahresabschluss-offenlegung",
    formId: "jahresabschluss-offenlegung",
    data: GIPFEL_JA_2025,
    status: "rueckfrage",
    submittedAt: "2026-11-09T20:14:09+01:00",
    review: {
      verdict: "prüfen",
      riskScore: 41,
      summary: "Angegebene Größenklasse „Kleinstkapitalgesellschaft“ passt nicht zu den gemeldeten Kennzahlen; Einreichung nach Ablauf der Offenlegungsfrist.",
      findings: [
        {
          severity: "warnung",
          field: "groessenklasse",
          message: "Umsatz (1,45 Mio. €) und Arbeitnehmer (12) überschreiten die Kleinst-Schwellen (900.000 € / 10 AN) – zwei von drei Merkmalen → „kleine Gesellschaft“.",
          evidence: "§ 221 Abs. 1a UGB idF BGBl. II Nr. 318/2024",
        },
        { severity: "warnung", field: "erkl_datum", message: "Offenlegungsfrist 30.09.2026 um 40 Tage überschritten – Zwangsstrafverfahren nach § 283 UGB möglich.", evidence: "§ 277 Abs. 1 UGB" },
        { severity: "info", field: "u_guv", message: "Für kleine GmbH/FlexCo genügt die Offenlegung von Bilanz und Anhang (§ 278 UGB) – keine fehlenden Unterlagen." },
      ],
      checkedAgainst: ["Firmenbuch", "Finanzamt", "ÖGK"],
      model: REVIEW_MODEL,
      at: "2026-11-09T20:14:44+01:00",
    },
    decision: {
      by: "Rpfl. Johann Kern (LG Innsbruck)",
      action: "rückfrage",
      comment: "Bitte Größenklasse korrigieren (kleine Gesellschaft) und Erklärung gem. § 277 Abs. 4 UGB neu abgeben.",
      at: "2026-11-11T08:47:00+01:00",
    },
    history: [
      { at: "2026-11-09T20:14:09+01:00", status: "eingereicht", note: "Elektronisch eingereicht", actor: "Lena Mair" },
      { at: "2026-11-09T20:14:44+01:00", status: "in_pruefung", note: "KI-Vorprüfung: prüfen (Risiko 41)", actor: "KI-Prüfassistent" },
      { at: "2026-11-11T08:47:00+01:00", status: "rueckfrage", note: "Größenklasse korrigieren.", actor: "Rpfl. Johann Kern" },
    ],
  },
  {
    id: "WE-2026-000104",
    companyId: "donauhandel",
    dutyId: "wiereg-meldung",
    formId: "wiereg-meldung",
    data: DONAU_WE,
    status: "in_pruefung",
    submittedAt: "2026-11-12T17:58:30+01:00",
    review: {
      verdict: "nicht plausibel",
      riskScore: 87,
      summary:
        "Gemeldete Eigentümerstruktur widerspricht dem Firmenbuch: Treuhandvereinbarung nicht offengelegt, Registernummer des obersten Rechtsträgers abweichend, möglicher Treffer auf der Sanktionsliste. Manuelle Prüfung und Rückfrage empfohlen – Entscheidung durch Sachbearbeitung.",
      findings: [
        {
          severity: "kritisch",
          field: "eigentuemer[0].treuhand",
          message: "Treuhandschaft als „nein“ gemeldet, laut Urkundensammlung hält Meridian Holdings Ltd die Anteile treuhändig (Treuhandvereinbarung 12.03.2025). Treugeber nicht offengelegt.",
          evidence: "Firmenbuch FN 598771 t – Urkundensammlung, Dokument vom 12.03.2025",
        },
        {
          severity: "kritisch",
          field: "eigentuemer[0]",
          message: "Möglicher Treffer auf EU-Sanktionsliste: „Andreas Keßler“, geb. 03.04.1971 (gemeldet: Andreas Kessler, geb. 08.04.1971) – Namensähnlichkeit 100 % nach Normalisierung, Geburtsdatum um 5 Tage abweichend.",
          evidence: "Sanktionsliste (Mock) EU-MOCK-0417",
        },
        {
          severity: "warnung",
          field: "oberste_rechtstraeger[0].registernummer",
          message: "Registernummer HE 412837 weicht vom Firmenbuch (HE 412873) ab – Zahlendreher oder anderer Rechtsträger.",
          evidence: "Firmenbuch FN 598771 t; Registrar of Companies Zypern (Mock)",
        },
        {
          severity: "warnung",
          field: "oberste_rechtstraeger[0].kontrolliert_durch",
          message: "Gesellschafterin der Meridian Holdings Ltd ist eine Nominee-Gesellschaft (Cyprus Nominee Shareholders Ltd); Kontrolle durch Andreas Kessler ist nicht belegt.",
          evidence: "Ausländisches Register HE 412873 (Mock)",
        },
        {
          severity: "warnung",
          field: "eigentuemer[0].ausweis_nummer",
          message: "Kein Wohnsitz im Inland – Art und Nummer des amtlichen Lichtbildausweises fehlen (§ 5 Abs. 1 Z 1 WiEReG).",
        },
        {
          severity: "warnung",
          field: "rt_anschrift",
          message: "Geschäftsanschrift „Handelskai 94“ weicht vom Firmenbuch („Dresdner Straße 189/4/12, 1200 Wien“, Eintragung 08.10.2026) ab.",
          evidence: "Firmenbuch FN 598771 t",
        },
        {
          severity: "info",
          field: "melder_name",
          message: "Geschäftsführer seit 02.10.2026; Hauptwohnsitz in Österreich erst seit 28.09.2026. Jährliche Bestätigung 2026 (fällig 05.06.2026) nicht eingelangt.",
          evidence: "Firmenbuch, ZMR, WiEReG-Register",
        },
      ],
      checkedAgainst: ["Firmenbuch", "Firmenbuch – Urkundensammlung", "WiEReG-Register", "ZMR", "Sanktions-/PEP-Liste", "Ausländisches Register (Zypern, Mock)"],
      model: REVIEW_MODEL,
      at: "2026-11-12T17:59:12+01:00",
    },
    history: [
      { at: "2026-11-12T17:58:30+01:00", status: "eingereicht", note: "Über USP eingereicht", actor: "Viktor Lang" },
      { at: "2026-11-12T17:59:12+01:00", status: "in_pruefung", note: "KI-Vorprüfung: nicht plausibel (Risiko 87) – Sachbearbeitung zugewiesen", actor: "KI-Prüfassistent" },
    ],
  },
  {
    id: "WE-2026-000105",
    companyId: "gipfelcode",
    dutyId: "wiereg-meldung",
    formId: "wiereg-meldung",
    data: GIPFEL_WE,
    status: "in_pruefung",
    submittedAt: "2026-11-16T10:31:52+01:00",
    review: {
      verdict: "plausibel",
      riskScore: 5,
      summary: "Freiwillige Meldung einer nach § 6 Abs. 2a WiEReG befreiten FlexCo zur Bereitstellung eines Compliance-Package. Angaben decken sich vollständig mit Firmenbuch und ZMR.",
      findings: [
        { severity: "info", field: "eigentuemer", message: "Sophie Gruber (15 %, Unternehmenswert-Anteile ohne Stimmrecht) korrekt nicht als wirtschaftliche Eigentümerin gemeldet.", evidence: "Firmenbuch FN 612904 b" },
      ],
      checkedAgainst: ["Firmenbuch", "WiEReG-Register", "ZMR", "Sanktions-/PEP-Liste"],
      model: REVIEW_MODEL,
      at: "2026-11-16T10:32:15+01:00",
    },
    history: [
      { at: "2026-11-16T10:31:52+01:00", status: "eingereicht", note: "Über Pflichtberichtsagent eingereicht", actor: "Lena Mair" },
      { at: "2026-11-16T10:32:15+01:00", status: "in_pruefung", note: "KI-Vorprüfung: plausibel (Risiko 5) – wartet auf Freigabe", actor: "KI-Prüfassistent" },
    ],
  },
];
