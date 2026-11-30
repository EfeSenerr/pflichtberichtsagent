// Katalog realer österreichischer Melde- und Berichtspflichten für Kapitalgesellschaften (Stand: November 2026).
// Rechtsgrundlagen und Fristen wurden gegen RIS (Bundesrecht konsolidiert, OGD-API) bzw. EUR-Lex geprüft.
// Aufwand (estMinutes) = Schätzung für ein KMU ohne Steuerberatung/Spezialsoftware pro Meldung – Demo-Annahme.
// Kosten: Annahme 55 €/h Vollkosten Verwaltungspersonal → estCostEUR = estMinutes / 60 × 55 (gerundet).
import type { Company, Duty } from "@/lib/types";

/** Annahme: 55 €/h Vollkosten Verwaltungspersonal (Lohn + Lohnnebenkosten + Arbeitsplatz). */
export const HOURLY_RATE_EUR = 55;

const ris = (gesetzesnummer: string, paragraf?: string, artikel?: boolean) =>
  paragraf
    ? `https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=${gesetzesnummer}&${artikel ? "Artikel" : "Paragraf"}=${paragraf}`
    : `https://www.ris.bka.gv.at/GeltendeFassung.wxe?Abfrage=Bundesnormen&Gesetzesnummer=${gesetzesnummer}`;

// RIS-Gesetzesnummern (über die RIS-OGD-API verifiziert)
const GN = {
  WiEReG: "20009980",
  WiEReG2027: "20013323",
  UGB: "10001702",
  UStG: "10004873",
  UStGBinnenmarkt: "10004929",
  KStG: "10004569",
  EStG: "10004570",
  ASVG: "10008147",
  KommStG: "10004841",
  GlBG: "20003395",
  AWG: "20002086",
  VerpackVO: "20008902",
  HandelsstatG: "10005922",
  KonjStatVO: "20002670",
} as const;

type DutyInput = Omit<Duty, "estCostEUR">;
const duty = (d: DutyInput): Duty => ({ ...d, estCostEUR: Math.round((d.estMinutes / 60) * HOURLY_RATE_EUR) });

export const DUTIES: Duty[] = [
  duty({
    id: "wiereg-meldung",
    title: "Meldung der wirtschaftlichen Eigentümer an das Register (WiEReG)",
    shortTitle: "WiEReG-Meldung",
    category: "Gesellschaftsrecht",
    authority: "BMF – Register der wirtschaftlichen Eigentümer (Statistik Austria als Auftragsverarbeiterin)",
    legalBasis: "§ 5 WiEReG iVm §§ 2, 3 WiEReG",
    risUrl: ris(GN.WiEReG, "5"),
    frequency: "anlassbezogen",
    deadline:
      "Binnen 4 Wochen nach Kenntnis einer Änderung; zusätzlich jährlich binnen 4 Wochen nach Fälligkeit der jährlichen Überprüfung (Bestätigung oder Änderung)",
    appliesWhen:
      "Alle Gesellschaften (GmbH, FlexCo, AG, OG, KG …), außer sie sind nach § 6 WiEReG befreit – z. B. GmbH/FlexCo/OG/KG, deren Gesellschafter ausschließlich natürliche Personen sind und bei denen keine Treuhand vorliegt",
    summary:
      "Sie müssen melden, welche natürlichen Personen letztlich hinter Ihrem Unternehmen stehen (mehr als 25 % Anteil oder Kontrolle – direkt oder über andere Gesellschaften). Ändert sich etwas, ist binnen vier Wochen eine Änderungsmeldung fällig.",
    estMinutes: 90,
    formId: "wiereg-meldung",
    exemptionsNote:
      "Befreiung nach § 6 WiEReG, wenn alle Gesellschafter natürliche Personen sind (Übernahme aus dem Firmenbuch). Achtung: Ab 10.07.2027 ersetzt das WiEReG 2027 (BGBl. I Nr. 94/2026, Umsetzung AMLR (EU) 2024/1624) das geltende Gesetz. Strafrahmen bis 200.000 € (§ 15 WiEReG).",
  }),
  duty({
    id: "jahresabschluss-offenlegung",
    title: "Offenlegung des Jahresabschlusses beim Firmenbuchgericht",
    shortTitle: "Offenlegung Jahresabschluss",
    category: "Gesellschaftsrecht",
    authority: "Firmenbuchgericht (Landesgericht bzw. Handelsgericht Wien) – Einreichung elektronisch",
    legalBasis: "§ 277 UGB iVm § 221 UGB (Größenklassen)",
    risUrl: ris(GN.UGB, "277"),
    frequency: "jährlich",
    deadline: "Spätestens 9 Monate nach dem Bilanzstichtag (bei Stichtag 31.12. also bis 30.09.)",
    appliesWhen: "Alle Kapitalgesellschaften (GmbH, FlexCo, AG) sowie verdeckte Kapitalgesellschaften (z. B. GmbH & Co KG)",
    summary:
      "Der Jahresabschluss muss jedes Jahr beim Firmenbuch eingereicht werden. Wie viel Sie offenlegen müssen, hängt von der Größenklasse ab (klein, mittelgroß, groß). Zusammen mit der Einreichung erklären Sie die Größenklasse.",
    estMinutes: 180,
    formId: "jahresabschluss-offenlegung",
    exemptionsNote:
      "Kleinst- und kleine GmbHs legen nur eine verkürzte Bilanz offen. Größenklassen-Schwellen seit BGBl. II Nr. 318/2024: klein ≤ 6,25 Mio. € Bilanzsumme / 12,5 Mio. € Umsatz / 50 AN; mittelgroß ≤ 25 Mio. € / 50 Mio. € / 250 AN. Zwangsstrafen bei Fristversäumnis (§ 283 UGB).",
  }),
  duty({
    id: "umsatzsteuervoranmeldung",
    title: "Umsatzsteuervoranmeldung (UVA)",
    shortTitle: "UVA",
    category: "Steuern",
    authority: "Finanzamt Österreich (FinanzOnline)",
    legalBasis: "§ 21 Abs. 1 UStG 1994",
    risUrl: ris(GN.UStG, "21"),
    frequency: "monatlich",
    deadline: "Am 15. des zweitfolgenden Monats (z. B. UVA für Oktober bis 15. Dezember)",
    appliesWhen:
      "Unternehmer mit Vorjahresumsatz über 100.000 €: monatlich; bis 100.000 €: quartalsweise. Kleinunternehmer (bis 55.000 € Umsatz) sind befreit",
    summary:
      "Jeden Monat berechnen Sie selbst die Umsatzsteuer abzüglich Vorsteuer und übermitteln das Ergebnis über FinanzOnline. Die Zahllast ist am selben Tag fällig.",
    estMinutes: 60,
    exemptionsNote: "Bei Umsätzen bis 55.000 € (Kleinunternehmerregelung) entfällt die Abgabe der UVA.",
  }),
  duty({
    id: "zusammenfassende-meldung",
    title: "Zusammenfassende Meldung (ZM) für innergemeinschaftliche Lieferungen",
    shortTitle: "Zusammenfassende Meldung",
    category: "Steuern",
    authority: "Finanzamt Österreich (FinanzOnline)",
    legalBasis: "Art. 21 Abs. 3 UStG 1994 (Binnenmarktregelung)",
    risUrl: ris(GN.UStGBinnenmarkt, "21", true),
    frequency: "monatlich",
    deadline: "Bis zum Ende des auf den Meldezeitraum folgenden Kalendermonats",
    appliesWhen: "Unternehmer, die steuerfreie innergemeinschaftliche Lieferungen oder Dienstleistungen an Unternehmer in anderen EU-Staaten erbringen",
    summary:
      "Wenn Sie Waren an Firmenkunden in anderen EU-Ländern liefern, melden Sie monatlich deren UID-Nummern und die Beträge. So kann die Steuer im Empfängerland kontrolliert werden.",
    estMinutes: 30,
    exemptionsNote: "Quartalsweise Abgabe möglich, wenn die UVA quartalsweise abgegeben wird. Lieferungen in Drittstaaten (z. B. Schweiz) sind nicht meldepflichtig.",
  }),
  duty({
    id: "intrastat",
    title: "Intrastat-Meldung (Statistik über den Warenverkehr in der EU)",
    shortTitle: "Intrastat",
    category: "Statistik",
    authority: "Statistik Austria",
    legalBasis: "Handelsstatistisches Gesetz 1995 iVm VO (EU) 2019/2152 (EBS) und Intrastat-Verordnung",
    risUrl: ris(GN.HandelsstatG),
    eurLexUrl: "https://eur-lex.europa.eu/eli/reg/2019/2152/oj",
    frequency: "monatlich",
    deadline: "Bis zum 10. Arbeitstag nach Ende des Berichtsmonats",
    appliesWhen:
      "Ab Berichtsjahr 2026: innergemeinschaftliche Versendungen ab 1,2 Mio. € oder Eingänge ab 5 Mio. € pro Jahr (jeweils je Verkehrsrichtung)",
    summary:
      "Wer viele Waren innerhalb der EU verschickt oder bezieht, meldet monatlich Warennummer, Menge, Wert und Partnerland an Statistik Austria. Die Pflicht gilt getrennt für Versendungen und Eingänge.",
    estMinutes: 120,
    exemptionsNote: "Unterhalb der Assimilationsschwellen keine Meldepflicht. Einmal meldepflichtig, gilt die Pflicht mindestens 13 Monate.",
  }),
  duty({
    id: "konjunkturerhebung",
    title: "Konjunkturerhebung im Produzierenden Bereich",
    shortTitle: "Konjunkturerhebung",
    category: "Statistik",
    authority: "Statistik Austria",
    legalBasis: "Konjunkturstatistik-Verordnung (Produzierender Bereich) iVm Bundesstatistikgesetz 2000 und VO (EU) 2019/2152",
    risUrl: ris(GN.KonjStatVO),
    frequency: "monatlich",
    deadline: "Bis zum 15. des dem Berichtsmonat folgenden Monats",
    appliesWhen:
      "Unternehmen der ÖNACE-Abschnitte B–F (Bergbau, Herstellung von Waren, Energie, Wasser, Bau) mit 20 oder mehr Beschäftigten; darunter nur, wenn von Statistik Austria als repräsentativ ausgewählt (Umsatz ab 1,5 Mio. €)",
    summary:
      "Produktionsbetriebe melden jeden Monat Produktion, Umsatz, Beschäftigte und Arbeitsstunden. Statistik Austria informiert die meldepflichtigen Unternehmen jeweils Ende Jänner schriftlich.",
    estMinutes: 75,
  }),
  duty({
    id: "mbgm",
    title: "Monatliche Beitragsgrundlagenmeldung (mBGM)",
    shortTitle: "mBGM",
    category: "Arbeit & Soziales",
    authority: "Österreichische Gesundheitskasse (ÖGK) – ELDA",
    legalBasis: "§ 34 Abs. 2 ASVG",
    risUrl: ris(GN.ASVG, "34"),
    frequency: "monatlich",
    deadline: "Bis zum 15. des Folgemonats (bei Eintritt nach dem 15.: bis zum 15. des übernächsten Monats)",
    appliesWhen: "Alle Dienstgeber mit mindestens einer pflichtversicherten Person",
    summary:
      "Für jede beschäftigte Person melden Sie monatlich die Beitragsgrundlagen an die ÖGK. Daraus werden die Sozialversicherungsbeiträge berechnet.",
    estMinutes: 60,
  }),
  duty({
    id: "lohnzettel-l16",
    title: "Lohnzettel L16 (Jahreslohnzettel)",
    shortTitle: "Lohnzettel L16",
    category: "Arbeit & Soziales",
    authority: "Finanzamt Österreich bzw. ÖGK (Übermittlung über ELDA/FinanzOnline)",
    legalBasis: "§ 84 EStG 1988",
    risUrl: ris(GN.EStG, "84"),
    frequency: "jährlich",
    deadline: "Elektronisch bis Ende Februar des Folgejahres; bei Beendigung des Dienstverhältnisses bis Ende des Folgemonats",
    appliesWhen: "Alle Arbeitgeber mit Dienstnehmer:innen",
    summary:
      "Für jede Person, die im Vorjahr bei Ihnen beschäftigt war, übermitteln Sie einen Jahreslohnzettel mit Bezügen und einbehaltener Lohnsteuer. Er ist Grundlage für die Arbeitnehmerveranlagung.",
    estMinutes: 90,
  }),
  duty({
    id: "kommunalsteuererklaerung",
    title: "Kommunalsteuererklärung",
    shortTitle: "Kommunalsteuer",
    category: "Steuern",
    authority: "Gemeinde der Betriebsstätte (Übermittlung über FinanzOnline)",
    legalBasis: "§ 11 Abs. 4 KommStG 1993",
    risUrl: ris(GN.KommStG, "11"),
    frequency: "jährlich",
    deadline: "Bis Ende März des Folgejahres (monatliche Entrichtung jeweils bis zum 15. des Folgemonats)",
    appliesWhen: "Unternehmen mit Dienstnehmer:innen in einer inländischen Betriebsstätte",
    summary:
      "Sie zahlen monatlich 3 % der Lohnsumme an die Gemeinde und geben einmal jährlich eine Erklärung ab, aufgeteilt auf alle Gemeinden mit Betriebsstätten.",
    estMinutes: 45,
  }),
  duty({
    id: "koerperschaftsteuererklaerung",
    title: "Körperschaftsteuererklärung",
    shortTitle: "KöSt-Erklärung",
    category: "Steuern",
    authority: "Finanzamt Österreich (FinanzOnline)",
    legalBasis: "§ 24 Abs. 3 KStG 1988 iVm § 134 BAO",
    risUrl: ris(GN.KStG, "24"),
    frequency: "jährlich",
    deadline: "Bis 30. April des Folgejahres, bei elektronischer Übermittlung bis 30. Juni (mit Steuerberatung Quotenregelung)",
    appliesWhen: "Alle Kapitalgesellschaften (GmbH, FlexCo, AG) und sonstige Körperschaften",
    summary:
      "Kapitalgesellschaften erklären jährlich ihren Gewinn; daraus wird die Körperschaftsteuer (23 %) festgesetzt. Die Erklärung baut auf dem Jahresabschluss auf.",
    estMinutes: 240,
    exemptionsNote: "Auch bei Verlust ist eine Erklärung abzugeben (Mindestkörperschaftsteuer).",
  }),
  duty({
    id: "einkommensbericht",
    title: "Einkommensbericht (Entgeltanalyse Frauen/Männer)",
    shortTitle: "Einkommensbericht",
    category: "Arbeit & Soziales",
    authority: "Intern: Übermittlung an den (Zentral-)Betriebsrat; Durchsetzung über das Arbeits- und Sozialgericht",
    legalBasis: "§ 11a GlBG iVm § 63 Abs. 6 GlBG",
    risUrl: ris(GN.GlBG, "11a"),
    frequency: "jährlich",
    deadline: "Alle zwei Jahre, im ersten Quartal des Folgejahres an den Betriebsrat",
    appliesWhen: "Arbeitgeber, die dauernd mehr als 150 Arbeitnehmer:innen beschäftigen",
    summary:
      "Größere Arbeitgeber erstellen alle zwei Jahre einen anonymisierten Bericht, der die Bezahlung von Frauen und Männern je Verwendungsgruppe vergleicht.",
    estMinutes: 480,
    exemptionsNote:
      "Die EU-Entgelttransparenz-Richtlinie (EU) 2023/970 (Umsetzungsfrist 7. Juni 2026) bringt künftig erweiterte Berichtspflichten – nationale Umsetzung beachten.",
  }),
  duty({
    id: "eudr-sorgfaltserklaerung",
    title: "Sorgfaltserklärung nach der EU-Entwaldungsverordnung (EUDR)",
    shortTitle: "EUDR-Sorgfaltserklärung",
    category: "Lieferkette & ESG",
    authority: "Bundesamt für Wald (Holz) bzw. Agrarmarkt Austria; Einreichung im EU-Informationssystem (TRACES)",
    legalBasis: "Art. 4 und Art. 33 VO (EU) 2023/1115, geändert durch VO (EU) 2025/2650",
    eurLexUrl: "https://eur-lex.europa.eu/eli/reg/2023/1115/oj",
    frequency: "anlassbezogen",
    deadline:
      "Vor jedem Inverkehrbringen oder jeder Ausfuhr – ab 30.12.2026 für große und mittlere Unternehmen, ab 30.06.2027 für Kleinst- und Kleinunternehmen",
    appliesWhen:
      "Unternehmen, die Rinder, Kakao, Kaffee, Ölpalme, Kautschuk, Soja oder Holz bzw. daraus hergestellte Erzeugnisse (z. B. Möbel, Papier) erstmals in der EU in Verkehr bringen oder ausführen",
    summary:
      "Wer Holz oder andere betroffene Rohstoffe aus Drittstaaten einführt oder Holzprodukte exportiert, muss nachweisen, dass dafür nach 2020 kein Wald gerodet wurde – mit Geodaten der Erntefläche – und vor dem Inverkehrbringen eine Sorgfaltserklärung abgeben.",
    estMinutes: 120,
    exemptionsNote:
      "Seit der Änderung durch VO (EU) 2025/2650 geben nachgelagerte Marktteilnehmer und Händler keine eigene Sorgfaltserklärung mehr ab. Für Holz, das vor dem 29.06.2023 erzeugt wurde, gilt bis 31.12.2029 weiter die EU-Holzhandelsverordnung.",
  }),
  duty({
    id: "verpackung-lizenzierung",
    title: "Lizenzierung von Verpackungen bei einem Sammel- und Verwertungssystem",
    shortTitle: "Verpackungslizenzierung",
    category: "Umwelt",
    authority: "BMLUK (Klimaschutzministerium) – Verpackungskoordinierungsstelle; Teilnahme bei einem genehmigten Sammel- und Verwertungssystem",
    legalBasis: "§§ 8, 10, 13 Verpackungsverordnung 2014 iVm § 13g AWG 2002",
    risUrl: ris(GN.VerpackVO),
    frequency: "jährlich",
    deadline: "Teilnahmevertrag binnen 2 Monaten nach erstmaligem Inverkehrbringen; laufende Mengenmeldungen an das System, Jahresmeldung bis 15. März",
    appliesWhen:
      "Hersteller, Importeure, Abpacker und Online-Händler, die verpackte Waren in Österreich in Verkehr bringen (Haushalts- und gewerbliche Verpackungen)",
    summary:
      "Wer Waren verpackt in Verkehr bringt, muss die Verpackungen bei einem Sammel- und Verwertungssystem lizenzieren und die Mengen melden. Damit wird Sammlung und Recycling finanziert.",
    estMinutes: 60,
    eurLexUrl: "https://eur-lex.europa.eu/eli/reg/2025/40/oj",
    exemptionsNote:
      "Entfällt, wenn eine vorgelagerte Vertriebsstufe die Verpackungen nachweislich bereits lizenziert hat. Pauschallösungen bis je 1.500 kg möglich. Die EU-Verpackungsverordnung (EU) 2025/40 (PPWR) ist ab 12.08.2026 anwendbar.",
  }),
  duty({
    id: "abfallwirtschaftskonzept",
    title: "Abfallwirtschaftskonzept und Abfallaufzeichnungen",
    shortTitle: "Abfallwirtschaftskonzept",
    category: "Umwelt",
    authority: "Bezirksverwaltungsbehörde / Landeshauptmann (Kontrolle); Abfallbilanz über EDM für Sammler und Behandler",
    legalBasis: "§ 10 und § 17 AWG 2002",
    risUrl: ris(GN.AWG, "10"),
    frequency: "anlassbezogen",
    deadline: "Erstellung bei Betriebsaufnahme, Fortschreibung bei wesentlichen Änderungen, spätestens alle 7 Jahre; Aufzeichnungen laufend",
    appliesWhen: "Abfallerzeuger mit mehr als 20 Arbeitnehmer:innen in einem Betrieb (Abfallwirtschaftskonzept); Aufzeichnungspflicht für alle Abfallbesitzer",
    summary:
      "Betriebe mit mehr als 20 Beschäftigten beschreiben in einem Abfallwirtschaftskonzept, welche Abfälle anfallen und wie sie vermieden und entsorgt werden. Eine jährliche Abfallbilanz melden nur Abfallsammler und -behandler.",
    estMinutes: 240,
  }),
  duty({
    id: "csrd-nachhaltigkeitsbericht",
    title: "Nachhaltigkeitsbericht nach CSRD/ESRS",
    shortTitle: "CSRD-Nachhaltigkeitsbericht",
    category: "Lieferkette & ESG",
    authority: "Firmenbuchgericht (Offenlegung im Lagebericht); Prüfung durch Abschlussprüfer",
    legalBasis: "§§ 243b, 267a UGB idF Nachhaltigkeitsberichtsgesetz (NaBeG); RL (EU) 2022/2464 idF RL (EU) 2026/470 (Omnibus I)",
    risUrl: ris(GN.UGB, "243b"),
    eurLexUrl: "https://eur-lex.europa.eu/eli/dir/2026/470/oj",
    frequency: "jährlich",
    deadline: "Als Teil des Lageberichts mit dem Jahresabschluss (Offenlegung binnen 9 Monaten)",
    appliesWhen: "Nach Omnibus I: Unternehmen bzw. Gruppen mit mehr als 1.000 Arbeitnehmer:innen UND mehr als 450 Mio. € Nettoumsatz",
    summary:
      "Sehr große Unternehmen berichten nach einheitlichen EU-Standards (ESRS) über Umwelt-, Sozial- und Governance-Themen. Seit dem Omnibus-Paket 2026 sind kleinere und mittlere Unternehmen nicht mehr erfasst.",
    estMinutes: 9600,
    exemptionsNote:
      "Unternehmen unter den neuen Schwellen sind ausgenommen, können aber freiwillig (z. B. nach dem VSME-Standard) berichten. Große Kunden dürfen von KMU nur begrenzt Daten einfordern (Value-Chain-Cap).",
  }),
  duty({
    id: "csddd-sorgfaltspflichten",
    title: "Lieferketten-Sorgfaltspflichten (CSDDD)",
    shortTitle: "CSDDD",
    category: "Lieferkette & ESG",
    authority: "Nationale Aufsichtsbehörde (Benennung in Österreich ausständig)",
    legalBasis: "RL (EU) 2024/1760 idF RL (EU) 2026/470 (Omnibus I)",
    eurLexUrl: "https://eur-lex.europa.eu/eli/dir/2024/1760/oj",
    frequency: "jährlich",
    deadline: "Anwendung ab 26.07.2029",
    appliesWhen: "Nach Omnibus I: Unternehmen bzw. Gruppen mit mehr als 5.000 Arbeitnehmer:innen UND mehr als 1,5 Mrd. € weltweitem Nettoumsatz",
    summary:
      "Nur sehr große Konzerne müssen Menschenrechts- und Umweltrisiken in ihrer Lieferkette ermitteln, vorbeugen und darüber berichten. Für KMU gilt die Pflicht nicht direkt.",
    estMinutes: 4800,
    exemptionsNote: "Österreichisches Umsetzungsgesetz noch nicht erlassen (Umsetzungsfrist laut Omnibus I: 26.07.2028).",
  }),
];

export function getDuty(id: string): Duty | undefined {
  return DUTIES.find((d) => d.id === id);
}

// ---------------------------------------------------------------------------------------------
// Hilfsfunktionen für die Regel-Engine
// ---------------------------------------------------------------------------------------------

export const EU_COUNTRIES = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT",
  "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
];

export const COUNTRY_NAMES: Record<string, string> = {
  AT: "Österreich", DE: "Deutschland", IT: "Italien", CH: "Schweiz", BA: "Bosnien und Herzegowina",
  HR: "Kroatien", BR: "Brasilien", CY: "Zypern", SI: "Slowenien", HU: "Ungarn", CZ: "Tschechien",
  SK: "Slowakei", PL: "Polen", FR: "Frankreich", NL: "Niederlande", US: "Vereinigte Staaten",
  CN: "China", TR: "Türkei", RS: "Serbien", AE: "Vereinigte Arabische Emirate", GB: "Vereinigtes Königreich",
  LI: "Liechtenstein", UA: "Ukraine", IN: "Indien",
};

export const countryName = (code: string) => COUNTRY_NAMES[code] ?? code;
const isEU = (code: string) => EU_COUNTRIES.includes(code);
const fmtEUR = (n: number) => new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
const list = (codes: string[]) => codes.map(countryName).join(", ");

export type SizeClass = "Kleinst" | "klein" | "mittelgroß" | "groß";

/** Größenklasse nach § 221 UGB mit Schwellen idF BGBl. II Nr. 318/2024 (2 von 3 Merkmalen). */
export function sizeClass(c: Pick<Company, "balanceSheetEUR" | "revenueEUR" | "employees" | "legalForm">): SizeClass {
  const exceeds = (bs: number, rev: number, emp: number) =>
    [c.balanceSheetEUR > bs, c.revenueEUR > rev, c.employees > emp].filter(Boolean).length >= 2;
  if (c.legalForm === "AG" && c.employees > 1000) return "groß";
  if (exceeds(25_000_000, 50_000_000, 250)) return "groß";
  if (exceeds(6_250_000, 12_500_000, 50)) return "mittelgroß";
  if (exceeds(450_000, 900_000, 10)) return "klein";
  return "Kleinst";
}

const oenaceDivision = (c: Company) => parseInt(c.oenace.code.slice(0, 2), 10);
const isProducing = (c: Company) => {
  const d = oenaceDivision(c);
  return d >= 5 && d <= 43;
};
const isManufacturingOrTrade = (c: Company) => {
  const d = oenaceDivision(c);
  return (d >= 10 && d <= 33) || (d >= 45 && d <= 47);
};
const hasActivity = (c: Company, re: RegExp) => c.activities.some((a) => re.test(a));
const isCapitalCompany = (c: Company) => c.legalForm === "GmbH" || c.legalForm === "AG" || c.legalForm === "FlexCo";

const EUDR_COMMODITIES = /holz|möbel|papier|zellstoff|kakao|schokolade|kaffee|soja|palmöl|ölpalme|kautschuk|gummi|rind|leder/i;

type Applicability = { applies: "ja" | "nein" | "prüfen"; reason: string };

/**
 * Deterministische Regel-Engine: prüft, ob eine Pflicht ein Unternehmen betrifft.
 * Dient als Fallback/Mock und als Grounding für das LLM (Produktion: LLM + RAG über RIS).
 */
export function checkApplicability(company: Company, duty: Duty): Applicability {
  const c = company;
  const employer = c.employees > 0;
  switch (duty.id) {
    case "wiereg-meldung": {
      if (c.legalForm === "e.U.") return { applies: "nein", reason: "Einzelunternehmen sind keine Rechtsträger im Sinne des § 1 WiEReG." };
      const treuhand = c.shareholders.find((s) => s.controlNote && /treuhand|nominee|syndikat/i.test(s.controlNote));
      if (treuhand)
        return {
          applies: "ja",
          reason: `Es besteht ein Treuhand-/Kontrollverhältnis (${treuhand.name}: ${treuhand.controlNote}) – keine Befreiung nach § 6 WiEReG, Meldung nach § 5 erforderlich.`,
        };
      const legal = c.shareholders.filter((s) => s.kind === "juristische Person");
      if (legal.length === 0 && c.legalForm !== "AG")
        return {
          applies: "nein",
          reason: `Alle Gesellschafter sind natürliche Personen – Meldebefreiung nach § 6 WiEReG; die wirtschaftlichen Eigentümer werden automatisch aus dem Firmenbuch übernommen. Bitte die jährliche Überprüfung (§ 3 Abs. 3) trotzdem dokumentieren.`,
        };
      return {
        applies: "ja",
        reason:
          legal.length > 0
            ? `Gesellschafter ist (auch) eine juristische Person (${legal.map((s) => `${s.name} ${s.sharePct} %`).join(", ")}) – keine Befreiung nach § 6 WiEReG. Meldung binnen 4 Wochen nach jeder Änderung und jährliche Bestätigung.`
            : "Aktiengesellschaften sind nicht nach § 6 WiEReG befreit – jährliche Meldung bzw. Bestätigung erforderlich.",
      };
    }
    case "jahresabschluss-offenlegung": {
      if (isCapitalCompany(c))
        return { applies: "ja", reason: `${c.legalForm} ist Kapitalgesellschaft; Größenklasse nach § 221 UGB: ${sizeClass(c)}. Frist: 9 Monate nach Bilanzstichtag.` };
      if (c.legalForm === "OG" || c.legalForm === "KG")
        return { applies: "prüfen", reason: "Nur offenlegungspflichtig, wenn kein unbeschränkt haftender Gesellschafter eine natürliche Person ist (z. B. GmbH & Co KG)." };
      return { applies: "nein", reason: "Einzelunternehmen unterliegen nicht der Offenlegung nach § 277 UGB." };
    }
    case "umsatzsteuervoranmeldung": {
      if (c.revenueEUR > 100_000) return { applies: "ja", reason: `Umsatz ${fmtEUR(c.revenueEUR)} > 100.000 € – monatliche UVA bis zum 15. des zweitfolgenden Monats.` };
      if (c.revenueEUR > 55_000) return { applies: "ja", reason: `Umsatz ${fmtEUR(c.revenueEUR)} ≤ 100.000 € – quartalsweise UVA.` };
      return { applies: "nein", reason: "Kleinunternehmerregelung (Umsatz bis 55.000 €) – keine UVA erforderlich." };
    }
    case "zusammenfassende-meldung": {
      const eu = c.exportsTo.filter((x) => isEU(x) && x !== "AT");
      if (eu.length > 0) return { applies: "ja", reason: `Innergemeinschaftliche Lieferungen nach ${list(eu)} – monatliche ZM bis Ende des Folgemonats.` };
      const nonEu = c.exportsTo.filter((x) => !isEU(x));
      return {
        applies: "nein",
        reason: nonEu.length ? `Exporte nur in Drittstaaten (${list(nonEu)}) – keine ZM, aber Ausfuhrnachweise nötig.` : "Keine Lieferungen in andere EU-Staaten.",
      };
    }
    case "intrastat": {
      const euOut = c.exportsTo.filter((x) => isEU(x) && x !== "AT");
      const euIn = c.importsFrom.filter((x) => isEU(x) && x !== "AT");
      if (c.intraEuDispatchesEUR !== undefined || c.intraEuArrivalsEUR !== undefined) {
        const out = c.intraEuDispatchesEUR ?? 0;
        const inn = c.intraEuArrivalsEUR ?? 0;
        const flows = [out >= 1_200_000 ? `Versendungen ${fmtEUR(out)} ≥ 1,2 Mio. €` : "", inn >= 5_000_000 ? `Eingänge ${fmtEUR(inn)} ≥ 5 Mio. €` : ""].filter(Boolean);
        if (flows.length) return { applies: "ja", reason: `Assimilationsschwelle überschritten: ${flows.join("; ")} (Schwellen ab 2026).` };
        return { applies: "nein", reason: `Versendungen ${fmtEUR(out)} und Eingänge ${fmtEUR(inn)} unter den Schwellen 1,2 Mio. € bzw. 5 Mio. €.` };
      }
      if (euOut.length || euIn.length)
        return { applies: "prüfen", reason: "EU-Warenverkehr vorhanden, Volumen unbekannt – Schwellen: Versendungen 1,2 Mio. €, Eingänge 5 Mio. € pro Jahr." };
      return { applies: "nein", reason: "Kein Warenverkehr mit anderen EU-Staaten." };
    }
    case "konjunkturerhebung": {
      if (isProducing(c) && c.employees >= 20)
        return { applies: "ja", reason: `ÖNACE ${c.oenace.code} (Produzierender Bereich) und ${c.employees} Beschäftigte ≥ 20 – monatliche Meldung bis zum 15. des Folgemonats.` };
      if (isProducing(c))
        return { applies: "prüfen", reason: "Produzierender Bereich, aber unter 20 Beschäftigte – nur meldepflichtig, wenn Statistik Austria Sie schriftlich auffordert." };
      return { applies: "nein", reason: `ÖNACE ${c.oenace.code} gehört nicht zum Produzierenden Bereich (Abschnitte B–F).` };
    }
    case "mbgm":
      return employer
        ? { applies: "ja", reason: `${c.employees} Dienstnehmer:innen – monatliche Meldung an die ÖGK bis zum 15. des Folgemonats.` }
        : { applies: "nein", reason: "Keine Dienstnehmer:innen." };
    case "lohnzettel-l16":
      return employer
        ? { applies: "ja", reason: `Für alle ${c.employees} Beschäftigten bis Ende Februar elektronisch.` }
        : { applies: "nein", reason: "Keine Dienstnehmer:innen." };
    case "kommunalsteuererklaerung":
      return employer
        ? { applies: "ja", reason: `Dienstnehmer:innen in der Betriebsstätte ${c.seat} – Jahreserklärung bis Ende März.` }
        : { applies: "nein", reason: "Keine Dienstnehmer:innen." };
    case "koerperschaftsteuererklaerung":
      return isCapitalCompany(c)
        ? { applies: "ja", reason: `${c.legalForm} ist körperschaftsteuerpflichtig.` }
        : { applies: "nein", reason: "Personengesellschaft/Einzelunternehmen – Gewinn wird bei den Gesellschaftern einkommensteuerlich erfasst." };
    case "einkommensbericht":
      return c.employees > 150
        ? { applies: "ja", reason: `${c.employees} Arbeitnehmer:innen > 150 – Bericht alle zwei Jahre an den Betriebsrat.` }
        : { applies: "nein", reason: `${c.employees} Arbeitnehmer:innen – Schwelle von 150 nicht überschritten.` };
    case "eudr-sorgfaltserklaerung": {
      const relevant = hasActivity(c, EUDR_COMMODITIES);
      if (!relevant) return { applies: "nein", reason: "Keine EUDR-relevanten Rohstoffe (Holz, Kakao, Kaffee, Soja, Palmöl, Kautschuk, Rinder) in Ihren Tätigkeiten." };
      const nonEuImports = c.importsFrom.filter((x) => !isEU(x));
      const nonEuExports = c.exportsTo.filter((x) => !isEU(x));
      const sc = sizeClass(c);
      const start = sc === "Kleinst" || sc === "klein" ? "30.06.2027" : "30.12.2026";
      if (nonEuImports.length || nonEuExports.length) {
        const parts = [
          nonEuImports.length ? `Einfuhr aus Drittstaaten (${list(nonEuImports)})` : "",
          nonEuExports.length ? `Ausfuhr in Drittstaaten (${list(nonEuExports)})` : "",
        ].filter(Boolean);
        return {
          applies: "ja",
          reason: `Sie sind Marktteilnehmer im Sinne der EUDR: ${parts.join(" und ")} von Holz bzw. Holzerzeugnissen. Für Ihre Größenklasse (${sc}) gilt die Pflicht ab ${start}. Sorgfaltserklärung inkl. Geodaten vor jedem Inverkehrbringen.`,
        };
      }
      return { applies: "prüfen", reason: "Relevante Rohstoffe nur aus der EU bezogen – als nachgelagerter Marktteilnehmer seit VO (EU) 2025/2650 keine eigene Sorgfaltserklärung, aber Aufbewahrungspflichten." };
    }
    case "verpackung-lizenzierung": {
      if (hasActivity(c, /verpack|online-handel|import/i) || isManufacturingOrTrade(c))
        return {
          applies: hasActivity(c, /verpack/i) ? "ja" : "prüfen",
          reason: hasActivity(c, /verpack/i)
            ? "Sie bringen verpackte Waren in Österreich in Verkehr – Teilnahme an einem Sammel- und Verwertungssystem und Mengenmeldung erforderlich."
            : "Herstellung oder Handel mit Waren – prüfen, ob Verpackungen bereits von einer vorgelagerten Stufe lizenziert sind.",
        };
      return { applies: "nein", reason: "Keine verpackten Waren im Umlauf (z. B. reine Software/Dienstleistung)." };
    }
    case "abfallwirtschaftskonzept":
      return c.employees > 20
        ? { applies: "ja", reason: `${c.employees} Arbeitnehmer:innen > 20 – Abfallwirtschaftskonzept nach § 10 AWG 2002 erforderlich (Fortschreibung alle 7 Jahre).` }
        : { applies: "nein", reason: "Höchstens 20 Arbeitnehmer:innen – kein Abfallwirtschaftskonzept, nur allgemeine Aufzeichnungspflicht (§ 17 AWG 2002)." };
    case "csrd-nachhaltigkeitsbericht": {
      const ok = c.employees > 1000 && c.revenueEUR > 450_000_000;
      return ok
        ? { applies: "ja", reason: `${c.employees.toLocaleString("de-AT")} Arbeitnehmer:innen und ${fmtEUR(c.revenueEUR)} Umsatz – über den Omnibus-Schwellen (>1.000 AN und >450 Mio. €).` }
        : {
            applies: "nein",
            reason: `Betrifft Sie NICHT: ${c.employees.toLocaleString("de-AT")} Arbeitnehmer:innen und ${fmtEUR(c.revenueEUR)} Umsatz – unter den Omnibus-Schwellen (>1.000 AN und >450 Mio. €).`,
          };
    }
    case "csddd-sorgfaltspflichten": {
      const ok = c.employees > 5000 && c.revenueEUR > 1_500_000_000;
      return ok
        ? { applies: "ja", reason: "Über den Schwellen (>5.000 AN und >1,5 Mrd. €) – Anwendung ab 26.07.2029." }
        : {
            applies: "nein",
            reason: `Betrifft Sie NICHT: ${c.employees.toLocaleString("de-AT")} Arbeitnehmer:innen und ${fmtEUR(c.revenueEUR)} Umsatz – unter den Schwellen (>5.000 AN und >1,5 Mrd. €; Anwendung ohnehin erst ab 26.07.2029).`,
          };
    }
    default:
      return { applies: "prüfen", reason: "Für diese Pflicht ist keine Regel hinterlegt – bitte manuell prüfen." };
  }
}
