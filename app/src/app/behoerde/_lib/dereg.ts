// Kennzahlen für das Deregulierungs-Dashboard. Alle Mengengerüste sind ausgewiesene Modellannahmen (Demo).
import { DUTIES, HOURLY_RATE_EUR } from "@/data/duties";
import type { Duty } from "@/lib/types";

/** Annahme: Einreichungen pro Jahr in Österreich je Pflicht (Größenordnung, gerundet; Demo-Modellrechnung). */
export const FILINGS_PER_YEAR: Record<string, number> = {
  "wiereg-meldung": 120_000,
  "jahresabschluss-offenlegung": 160_000,
  umsatzsteuervoranmeldung: 300_000 * 12,
  "zusammenfassende-meldung": 60_000 * 12,
  intrastat: 10_000 * 12,
  konjunkturerhebung: 6_000 * 12,
  mbgm: 230_000 * 12,
  "lohnzettel-l16": 230_000,
  kommunalsteuererklaerung: 230_000,
  koerperschaftsteuererklaerung: 170_000,
  einkommensbericht: 1_500,
  "eudr-sorgfaltserklaerung": 8_000 * 6,
  "verpackung-lizenzierung": 40_000,
  abfallwirtschaftskonzept: 5_000,
  "csrd-nachhaltigkeitsbericht": 100,
  "csddd-sorgfaltspflichten": 30,
};

export { HOURLY_RATE_EUR };

/** Annahme Behördenseite: manuelle Erstprüfung 30 min, mit KI-Vorprüfung 15 min, Vollkosten 65 €/h. */
export const REVIEW_MINUTES_MANUAL = 30;
export const REVIEW_MINUTES_AI = 15;
export const STATE_HOURLY_RATE_EUR = 65;
export const SAVING_PER_REVIEW_EUR = ((REVIEW_MINUTES_MANUAL - REVIEW_MINUTES_AI) / 60) * STATE_HOURLY_RATE_EUR;

export type DutyBurden = Duty & { filings: number; burdenEUR: number };

export function dutyBurdens(): DutyBurden[] {
  return DUTIES.map((d) => {
    const filings = FILINGS_PER_YEAR[d.id] ?? 0;
    return { ...d, filings, burdenEUR: filings * d.estCostEUR };
  }).sort((a, b) => b.burdenEUR - a.burdenEUR);
}

export const totalBurdenEUR = () => dutyBurdens().reduce((s, d) => s + d.burdenEUR, 0);

/** Datenfelder, die von mehreren Pflichten (oft verschiedener Behörden) erneut abgefragt werden. */
export type DataField = {
  id: string;
  label: string;
  /** Pflicht, die als Primärquelle dient (einmal erfassen, dann weiterverwenden). */
  primary: string;
  duties: string[];
  /** Annahme: Minuten je Einreichung für Zusammensuchen und Eintragen dieses Datenblocks. */
  minutes: number;
  note: string;
};

export const DATA_FIELDS: DataField[] = [
  {
    id: "beschaeftigte",
    label: "Beschäftigtenzahl",
    primary: "mbgm",
    duties: ["mbgm", "jahresabschluss-offenlegung", "konjunkturerhebung", "einkommensbericht", "kommunalsteuererklaerung", "csrd-nachhaltigkeitsbericht"],
    minutes: 6,
    note: "Liegt der ÖGK monatlich je Dienstnehmer vor.",
  },
  {
    id: "lohnsumme",
    label: "Lohn- und Gehaltssumme",
    primary: "mbgm",
    duties: ["mbgm", "lohnzettel-l16", "kommunalsteuererklaerung", "konjunkturerhebung", "einkommensbericht"],
    minutes: 10,
    note: "Beitragsgrundlagen werden bereits monatlich gemeldet.",
  },
  {
    id: "umsatz",
    label: "Umsatzerlöse",
    primary: "umsatzsteuervoranmeldung",
    duties: ["umsatzsteuervoranmeldung", "koerperschaftsteuererklaerung", "jahresabschluss-offenlegung", "konjunkturerhebung", "csrd-nachhaltigkeitsbericht"],
    minutes: 8,
    note: "Monatlich über FinanzOnline vorhanden.",
  },
  {
    id: "eu-lieferungen",
    label: "Innergemeinschaftliche Lieferungen",
    primary: "zusammenfassende-meldung",
    duties: ["zusammenfassende-meldung", "intrastat", "umsatzsteuervoranmeldung"],
    minutes: 15,
    note: "UID-Empfänger und Werte bereits in der ZM.",
  },
  {
    id: "gesellschafter",
    label: "Gesellschafter und Beteiligungen",
    primary: "jahresabschluss-offenlegung",
    duties: ["wiereg-meldung", "jahresabschluss-offenlegung", "koerperschaftsteuererklaerung"],
    minutes: 12,
    note: "Im Firmenbuch eingetragen und öffentlich.",
  },
  {
    id: "stammdaten",
    label: "Firmenstammdaten (Name, Sitz, FN, UID)",
    primary: "jahresabschluss-offenlegung",
    duties: DUTIES.filter((d) => d.id !== "einkommensbericht").map((d) => d.id),
    minutes: 2,
    note: "Firmenbuch und Unternehmensregister (UR) als Quelle.",
  },
  {
    id: "groessenklasse",
    label: "Bilanzsumme / Größenklasse",
    primary: "jahresabschluss-offenlegung",
    duties: ["jahresabschluss-offenlegung", "koerperschaftsteuererklaerung", "csrd-nachhaltigkeitsbericht", "csddd-sorgfaltspflichten"],
    minutes: 10,
    note: "Aus dem Jahresabschluss ableitbar.",
  },
];

export type DuplicateRow = DataField & { authorities: number; redundantFilings: number; potentialEUR: number };

const authorityKey = (d: Duty) => d.authority.split(/[ (–;]/)[0];

export function duplicateFields(): DuplicateRow[] {
  const byId = new Map(DUTIES.map((d) => [d.id, d]));
  return DATA_FIELDS.map((f) => {
    const duties = f.duties.map((id) => byId.get(id)).filter((d): d is Duty => !!d);
    const authorities = new Set(duties.map(authorityKey)).size;
    const redundantFilings = duties.filter((d) => d.id !== f.primary).reduce((s, d) => s + (FILINGS_PER_YEAR[d.id] ?? 0), 0);
    return { ...f, authorities, redundantFilings, potentialEUR: Math.round((redundantFilings * f.minutes * HOURLY_RATE_EUR) / 60) };
  })
    .filter((r) => r.duties.length >= 2)
    .sort((a, b) => b.potentialEUR - a.potentialEUR);
}

export type Proposal = {
  title: string;
  kind: "Zusammenlegen" | "Once-only" | "Schwellenwert" | "Automatisieren" | "Streichen";
  description: string;
  duties: string[];
  impactEUR: number;
  legalBasis: string;
};

export type ProposalSet = { proposals: Proposal[]; model: string; at: string; mode: "llm" | "statisch" };

const burdenOf = (id: string) => dutyBurdens().find((d) => d.id === id)?.burdenEUR ?? 0;
const share = (id: string, f: number) => Math.round(burdenOf(id) * f);

export function staticProposals(): ProposalSet {
  return {
    model: "Regelwerk (statisch, ohne Sprachmodell)",
    at: new Date(0).toISOString(),
    mode: "statisch",
    proposals: [
      {
        title: "Kommunalsteuererklärung aus mBGM vorbefüllen",
        kind: "Once-only",
        description:
          "Die Bemessungsgrundlage (Lohnsumme je Betriebsstätte) liegt der ÖGK monatlich vor. Die Gemeinde erhält einen vorbefüllten Bescheid-Entwurf, das Unternehmen bestätigt nur noch.",
        duties: ["kommunalsteuererklaerung", "mbgm"],
        impactEUR: share("kommunalsteuererklaerung", 0.8),
        legalBasis: "§ 11 Abs. 4 KommStG 1993; § 34 Abs. 2 ASVG",
      },
      {
        title: "Zusammenfassende Meldung in die UVA integrieren",
        kind: "Zusammenlegen",
        description:
          "Gleicher Kanal (FinanzOnline), gleiche Datenbasis: Die Empfänger-UID und Beträge werden als Anhang der UVA übermittelt statt als eigene Meldung mit abweichender Frist.",
        duties: ["zusammenfassende-meldung", "umsatzsteuervoranmeldung"],
        impactEUR: share("zusammenfassende-meldung", 0.6),
        legalBasis: "Art. 21 Abs. 3 UStG 1994 (Binnenmarktregelung); § 21 UStG 1994",
      },
      {
        title: "Intrastat-Versendungen aus ZM-Daten ableiten",
        kind: "Once-only",
        description:
          "Die EBS-Verordnung erlaubt den Austausch von Mikrodaten zwischen Mitgliedstaaten. Versendungswerte werden aus der ZM übernommen, nur Warennummer und Gewicht bleiben zu melden.",
        duties: ["intrastat", "zusammenfassende-meldung"],
        impactEUR: share("intrastat", 0.4),
        legalBasis: "VO (EU) 2019/2152 Art. 11; Handelsstatistisches Gesetz 1995",
      },
      {
        title: "Jährliche WiEReG-Bestätigung automatisch bei unverändertem Firmenbuchstand",
        kind: "Automatisieren",
        description:
          "Ist die Beteiligungskette vollständig aus dem Firmenbuch ableitbar und seit der letzten Meldung unverändert, gilt die jährliche Überprüfung als bestätigt. Meldung nur bei Abweichungen.",
        duties: ["wiereg-meldung"],
        impactEUR: share("wiereg-meldung", 0.35),
        legalBasis: "§ 5 Abs. 1 und § 6 WiEReG",
      },
      {
        title: "Konjunkturerhebung aus Verwaltungsdaten speisen",
        kind: "Schwellenwert",
        description:
          "Umsatz und Beschäftigte aus UVA und mBGM übernehmen; die Primärerhebung auf Großunternehmen über einem angehobenen Schwellenwert beschränken.",
        duties: ["konjunkturerhebung", "umsatzsteuervoranmeldung", "mbgm"],
        impactEUR: share("konjunkturerhebung", 0.5),
        legalBasis: "Konjunkturstatistik-Verordnung; § 10 Bundesstatistikgesetz 2000",
      },
      {
        title: "Größenklasse einmal feststellen, überall verwenden",
        kind: "Once-only",
        description:
          "Die Größenklasse aus der Offenlegung wird in FinanzOnline und für CSRD-Anwendbarkeit übernommen, statt in jeder Erklärung neu erklärt zu werden.",
        duties: ["jahresabschluss-offenlegung", "koerperschaftsteuererklaerung", "csrd-nachhaltigkeitsbericht"],
        impactEUR: share("jahresabschluss-offenlegung", 0.08) + share("koerperschaftsteuererklaerung", 0.03),
        legalBasis: "§ 221 UGB; § 277 UGB",
      },
    ],
  };
}
