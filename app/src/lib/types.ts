// Shared domain contracts for company side (Unternehmen) and state side (Behörde).

export type Shareholder = {
  name: string;
  kind: "natürliche Person" | "juristische Person";
  birthDate?: string; // natural persons, ISO date
  nationality?: string;
  residence?: string; // country of residence
  firmenbuchNr?: string; // legal persons
  sharePct: number;
  votingPct?: number;
  controlNote?: string; // e.g. Treuhand, Syndikatsvertrag
};

export type Company = {
  id: string; // slug
  name: string;
  legalForm: "GmbH" | "AG" | "OG" | "KG" | "e.U." | "FlexCo";
  firmenbuchNr: string; // e.g. "FN 512345 k"
  uid: string; // ATU12345678
  seat: string;
  address: string;
  founded: string; // ISO date
  oenace: { code: string; label: string };
  employees: number;
  revenueEUR: number;
  balanceSheetEUR: number;
  fiscalYearEnd: string; // "12-31"
  exportsTo: string[];
  importsFrom: string[];
  activities: string[]; // free-text tags e.g. "Holzverarbeitung", "Import Tropenholz"
  managingDirectors: { name: string; birthDate: string; since: string }[];
  shareholders: Shareholder[];
  // Optional trade volumes (Vorjahr) – used for Intrastat thresholds.
  intraEuDispatchesEUR?: number; // innergemeinschaftliche Versendungen
  intraEuArrivalsEUR?: number; // innergemeinschaftliche Eingänge
  // Data the state already has (once-only): marks which register is the source
  sources: Record<string, string>; // field -> "Firmenbuch" | "WiEReG-Register" | "Finanzamt" | ...
};

export type Frequency = "jährlich" | "monatlich" | "quartalsweise" | "anlassbezogen" | "einmalig";

export type Duty = {
  id: string;
  title: string;
  shortTitle: string;
  category: "Gesellschaftsrecht" | "Steuern" | "Statistik" | "Arbeit & Soziales" | "Umwelt" | "Lieferkette & ESG" | "Gewerbe";
  authority: string; // e.g. "BMF – Register wirtschaftlicher Eigentümer"
  legalBasis: string; // e.g. "§ 5 WiEReG"
  risUrl?: string;
  eurLexUrl?: string;
  frequency: Frequency;
  deadline: string; // human readable
  appliesWhen: string; // human readable applicability rule
  summary: string; // 1-2 sentences, plain German
  estMinutes: number; // effort per filing for an SME without help
  estCostEUR: number; // estMinutes × hourly rate (documented assumption)
  formId?: string; // demo form available
  exemptionsNote?: string;
};

export type FieldType = "text" | "date" | "number" | "percent" | "select" | "checkbox" | "textarea";

export type FormField = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  help?: string;
};

export type FormSection = {
  id: string;
  title: string;
  repeatable?: boolean; // e.g. one entry per beneficial owner
  fields: FormField[];
};

export type FormSchema = {
  id: string;
  dutyId: string;
  title: string;
  authority: string;
  sections: FormSection[];
};

// Prefilled value with provenance for the "once-only" story.
export type FieldValue = {
  value: string | number | boolean | null;
  source?: string; // "Firmenbuch", "Gesellschaftsvertrag.pdf", "Eingabe", "KI-Vorschlag"
  confidence?: number; // 0..1
};

export type FormData = Record<string, FieldValue | Record<string, FieldValue>[]>; // repeatable sections are arrays

export type SubmissionStatus = "eingereicht" | "in_pruefung" | "rueckfrage" | "genehmigt" | "abgelehnt";

export type Finding = {
  severity: "info" | "warnung" | "kritisch";
  field?: string;
  message: string;
  evidence?: string; // what was compared, register reference
};

export type AiReview = {
  verdict: "plausibel" | "prüfen" | "nicht plausibel";
  riskScore: number; // 0..100
  summary: string;
  findings: Finding[];
  checkedAgainst: string[]; // registers consulted
  model: string;
  at: string;
};

export type Decision = {
  by: string;
  action: "genehmigen" | "rückfrage" | "ablehnen";
  comment: string;
  at: string;
};

export type Submission = {
  id: string; // e.g. "WE-2026-000123"
  companyId: string;
  dutyId: string;
  formId: string;
  data: FormData;
  status: SubmissionStatus;
  submittedAt: string;
  review?: AiReview;
  decision?: Decision;
  history: { at: string; status: SubmissionStatus; note: string; actor: string }[];
};
