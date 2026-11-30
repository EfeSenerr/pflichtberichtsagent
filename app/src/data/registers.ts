// Mock-Daten für Demo – simulierte staatliche Register für die KI-gestützte Prüfung auf Behördenseite.
// Alle Personen, Firmenbuch-/Registernummern und Listeneinträge sind frei erfunden.
// Produktion: Firmenbuch-Abfrage (Justiz), WiEReG-Register (BMF), ZMR (BMI), Sanktionslisten (EU/UN) via Schnittstellen.

export type FirmenbuchShareholder = {
  name: string;
  kind: "natürliche Person" | "juristische Person";
  birthDate?: string;
  firmenbuchNr?: string; // FN oder ausländische Registernummer
  sharePct: number;
  stammeinlageEUR?: number;
  note?: string;
};

export type FirmenbuchEntry = {
  fn: string; // z. B. "FN 287413 g"
  name: string;
  legalForm: string;
  seat: string;
  address: string;
  court: string; // Firmenbuchgericht bzw. ausländisches Register
  foreign?: boolean;
  registeredAt: string;
  stammkapitalEUR?: number;
  managingDirectors: { name: string; birthDate: string; since: string; until?: string; vertretung: string }[];
  shareholders: FirmenbuchShareholder[];
  lastChange: string; // Datum der letzten Eintragung
  lastChangeNote: string;
  pendingApplications?: { filedAt: string; subject: string }[];
  documents?: { date: string; title: string }[]; // Urkundensammlung
  companyId?: string; // Verknüpfung zu COMPANIES
};

export type WiEReGOwner = {
  firstName: string;
  lastName: string;
  birthDate: string;
  birthPlace?: string;
  nationality: string;
  residenceCountry: string;
  type: "direkt" | "indirekt";
  sharePct: number;
  controlType: string;
  viaEntity?: string; // oberster Rechtsträger bei indirektem Eigentum
  viaEntityRegNr?: string;
};

export type WiEReGEntry = {
  companyId: string;
  fn: string;
  exempt: boolean; // § 6 WiEReG – Daten werden aus dem Firmenbuch übernommen
  lastReportAt: string;
  lastReportType: "Erstmeldung" | "Änderungsmeldung" | "jährliche Bestätigung" | "automatische Übernahme (§ 6)";
  nextAnnualReviewDue?: string;
  owners: WiEReGOwner[];
  trustDeclared: boolean; // Treuhandschaft gemeldet
  reportingPerson: string;
  notes?: string[];
};

export type SanctionsPepEntry = {
  id: string;
  name: string;
  aliases?: string[];
  birthDate?: string;
  nationality?: string;
  list: "EU-Sanktionsliste (Mock)" | "UN-Sanktionsliste (Mock)" | "PEP-Liste (Mock)";
  listedSince: string;
  remark: string;
};

export type ZmrPerson = {
  name: string;
  birthDate: string;
  birthPlace: string;
  nationality: string;
  mainResidence: string;
  registeredSince: string;
};

// ---------------------------------------------------------------------------------------------
// Firmenbuch
// ---------------------------------------------------------------------------------------------
export const FIRMENBUCH: FirmenbuchEntry[] = [
  {
    fn: "FN 287413 g",
    companyId: "alpenholz",
    name: "Alpenholz Möbel GmbH",
    legalForm: "Gesellschaft mit beschränkter Haftung",
    seat: "Graz",
    address: "Puchstraße 112, 8020 Graz",
    court: "Landesgericht für ZRS Graz",
    registeredAt: "2006-03-14",
    stammkapitalEUR: 100_000,
    managingDirectors: [
      { name: "Maria Steiner", birthDate: "1979-06-21", since: "2015-01-01", vertretung: "vertritt seit 01.01.2015 selbständig" },
      { name: "Thomas Steiner", birthDate: "1988-03-12", since: "2024-07-01", vertretung: "vertritt seit 01.07.2024 gemeinsam mit einem weiteren Geschäftsführer" },
      { name: "Josef Steiner", birthDate: "1951-09-02", since: "2006-03-14", until: "2014-12-31", vertretung: "gelöscht" },
    ],
    shareholders: [
      { name: "Maria Steiner", kind: "natürliche Person", birthDate: "1979-06-21", sharePct: 40, stammeinlageEUR: 40_000 },
      { name: "Thomas Steiner", kind: "natürliche Person", birthDate: "1988-03-12", sharePct: 25, stammeinlageEUR: 25_000 },
      { name: "Steiner Beteiligungs GmbH", kind: "juristische Person", firmenbuchNr: "FN 401118 m", sharePct: 35, stammeinlageEUR: 35_000 },
    ],
    lastChange: "2024-07-09",
    lastChangeNote: "Eintragung Geschäftsführer Thomas Steiner",
    pendingApplications: [
      { filedAt: "2026-11-04", subject: "Abtretung eines Geschäftsanteils (Stammeinlage 5.000 €) Maria Steiner → Thomas Steiner, Notariatsakt vom 30.10.2026" },
    ],
    documents: [
      { date: "2006-02-20", title: "Gesellschaftsvertrag (Errichtungserklärung)" },
      { date: "2019-05-17", title: "Nachtrag zum Gesellschaftsvertrag – Einbringung Steiner Beteiligungs GmbH" },
      { date: "2026-09-25", title: "Jahresabschluss zum 31.12.2025" },
    ],
  },
  {
    fn: "FN 401118 m",
    name: "Steiner Beteiligungs GmbH",
    legalForm: "Gesellschaft mit beschränkter Haftung",
    seat: "Graz",
    address: "Puchstraße 112, 8020 Graz",
    court: "Landesgericht für ZRS Graz",
    registeredAt: "2013-06-04",
    stammkapitalEUR: 35_000,
    managingDirectors: [{ name: "Josef Steiner", birthDate: "1951-09-02", since: "2013-06-04", vertretung: "vertritt seit 04.06.2013 selbständig" }],
    shareholders: [
      { name: "Josef Steiner", kind: "natürliche Person", birthDate: "1951-09-02", sharePct: 60, stammeinlageEUR: 21_000 },
      { name: "Anna Steiner-Wolf", kind: "natürliche Person", birthDate: "1982-12-05", sharePct: 40, stammeinlageEUR: 14_000 },
    ],
    lastChange: "2019-05-22",
    lastChangeNote: "Änderung Gesellschafterstruktur",
  },
  {
    fn: "FN 598771 t",
    companyId: "donauhandel",
    name: "Donau Handels GmbH",
    legalForm: "Gesellschaft mit beschränkter Haftung",
    seat: "Wien",
    address: "Dresdner Straße 189/4/12, 1200 Wien",
    court: "Handelsgericht Wien",
    registeredAt: "2024-05-08",
    stammkapitalEUR: 10_000,
    managingDirectors: [
      { name: "Viktor Lang", birthDate: "1984-11-30", since: "2026-10-02", vertretung: "vertritt seit 02.10.2026 selbständig" },
      { name: "Petra Novak", birthDate: "1990-07-15", since: "2024-05-08", until: "2026-10-01", vertretung: "gelöscht" },
    ],
    shareholders: [
      {
        name: "Meridian Holdings Ltd",
        kind: "juristische Person",
        firmenbuchNr: "HE 412873",
        sharePct: 100,
        stammeinlageEUR: 10_000,
        note: "Laut Urkundensammlung: Treuhandvereinbarung vom 12.03.2025 – Anteile werden treuhändig für Dritte gehalten",
      },
    ],
    lastChange: "2026-10-08",
    lastChangeNote: "Wechsel Geschäftsführung (Petra Novak gelöscht, Viktor Lang eingetragen); Sitzverlegung innerhalb Wiens",
    documents: [
      { date: "2024-04-30", title: "Errichtungserklärung" },
      { date: "2025-03-12", title: "Treuhandvereinbarung (Abschrift)" },
      { date: "2026-10-02", title: "Gesellschafterbeschluss Abberufung/Bestellung Geschäftsführung" },
    ],
  },
  {
    fn: "HE 412873",
    foreign: true,
    name: "Meridian Holdings Ltd",
    legalForm: "Private Company Limited by Shares",
    seat: "Limassol",
    address: "Arch. Makariou III 155, 3026 Limassol, Zypern",
    court: "Registrar of Companies and Intellectual Property, Zypern",
    registeredAt: "2023-11-21",
    managingDirectors: [{ name: "Nominee Directors Services Ltd", birthDate: "", since: "2023-11-21", vertretung: "Director (Nominee)" }],
    shareholders: [
      { name: "Cyprus Nominee Shareholders Ltd", kind: "juristische Person", firmenbuchNr: "HE 300114", sharePct: 100, note: "Nominee-Gesellschafter" },
    ],
    lastChange: "2025-03-10",
    lastChangeNote: "Wechsel Nominee Shareholder (Angabe laut ausländischem Register, Mock)",
  },
  {
    fn: "FN 612904 b",
    companyId: "gipfelcode",
    name: "GipfelCode FlexCo",
    legalForm: "Flexible Kapitalgesellschaft",
    seat: "Innsbruck",
    address: "Grabenweg 68, 6020 Innsbruck",
    court: "Landesgericht Innsbruck",
    registeredAt: "2024-02-01",
    stammkapitalEUR: 10_000,
    managingDirectors: [
      { name: "Lena Mair", birthDate: "1993-08-14", since: "2024-02-01", vertretung: "vertritt seit 01.02.2024 selbständig" },
      { name: "Jakob Pichler", birthDate: "1991-01-27", since: "2024-02-01", vertretung: "vertritt seit 01.02.2024 selbständig" },
    ],
    shareholders: [
      { name: "Lena Mair", kind: "natürliche Person", birthDate: "1993-08-14", sharePct: 50, stammeinlageEUR: 5_000 },
      { name: "Jakob Pichler", kind: "natürliche Person", birthDate: "1991-01-27", sharePct: 35, stammeinlageEUR: 3_500 },
      { name: "Sophie Gruber", kind: "natürliche Person", birthDate: "1995-05-03", sharePct: 15, stammeinlageEUR: 1_500, note: "Unternehmenswert-Beteiligung" },
    ],
    lastChange: "2025-06-12",
    lastChangeNote: "Ausgabe von Unternehmenswert-Anteilen",
  },
  {
    fn: "FN 102938 s",
    companyId: "traunmaschinen",
    name: "Traunviertler Maschinenbau AG",
    legalForm: "Aktiengesellschaft",
    seat: "Steyr",
    address: "Ennser Straße 45, 4400 Steyr",
    court: "Landesgericht Steyr",
    registeredAt: "1962-04-02",
    stammkapitalEUR: 24_000_000,
    managingDirectors: [
      { name: "Dr. Claudia Huemer", birthDate: "1971-02-09", since: "2017-07-01", vertretung: "Vorstandsvorsitzende, vertritt gemeinsam mit einem weiteren Vorstandsmitglied" },
      { name: "Martin Eder", birthDate: "1976-10-18", since: "2021-01-01", vertretung: "Vorstand, vertritt gemeinsam mit einem weiteren Vorstandsmitglied" },
    ],
    shareholders: [
      { name: "Huemer Privatstiftung", kind: "juristische Person", firmenbuchNr: "FN 189456 p", sharePct: 58 },
      { name: "OÖ Industrie Beteiligungs GmbH", kind: "juristische Person", firmenbuchNr: "FN 245678 b", sharePct: 27 },
      { name: "TMB Mitarbeiterbeteiligungs-Privatstiftung", kind: "juristische Person", firmenbuchNr: "FN 377120 k", sharePct: 15 },
    ],
    lastChange: "2025-05-28",
    lastChangeNote: "Wiederbestellung Vorstand",
  },
  {
    fn: "FN 189456 p",
    name: "Huemer Privatstiftung",
    legalForm: "Privatstiftung",
    seat: "Steyr",
    address: "Ennser Straße 45, 4400 Steyr",
    court: "Landesgericht Steyr",
    registeredAt: "1999-12-15",
    managingDirectors: [
      { name: "Dr. Helmut Kastner", birthDate: "1958-03-22", since: "2026-10-20", vertretung: "Stiftungsvorstand (Vorsitz)" },
      { name: "Dr. Brigitte Aigner", birthDate: "1955-11-30", since: "1999-12-15", until: "2026-10-19", vertretung: "gelöscht" },
    ],
    shareholders: [],
    lastChange: "2026-10-27",
    lastChangeNote: "Änderung Stiftungsvorstand (Vorsitz). Stifter: Ing. Franz Huemer (geb. 1939, verst. 2021); Begünstigte laut WiEReG-Register",
  },
  {
    fn: "FN 245678 b",
    name: "OÖ Industrie Beteiligungs GmbH",
    legalForm: "Gesellschaft mit beschränkter Haftung",
    seat: "Linz",
    address: "Landstraße 77, 4020 Linz",
    court: "Landesgericht Linz",
    registeredAt: "2004-09-10",
    stammkapitalEUR: 500_000,
    managingDirectors: [{ name: "Mag. Stefan Wimmer", birthDate: "1974-06-01", since: "2016-01-01", vertretung: "vertritt selbständig" }],
    shareholders: [{ name: "Streubesitz (> 40 Gesellschafter, keiner über 10 %)", kind: "juristische Person", sharePct: 100 }],
    lastChange: "2024-11-05",
    lastChangeNote: "Gesellschafterwechsel",
  },
];

// ---------------------------------------------------------------------------------------------
// WiEReG-Register (aktueller Registerstand)
// ---------------------------------------------------------------------------------------------
export const WIEREG_REGISTER: WiEReGEntry[] = [
  {
    // Veraltet: Abtretung vom 30.10.2026 (Thomas 25 % → 30 %) noch nicht gemeldet → Änderungsmeldung fällig bis 27.11.2026.
    companyId: "alpenholz",
    fn: "FN 287413 g",
    exempt: false, // juristische Person als Gesellschafterin → keine Befreiung nach § 6 Abs. 2
    lastReportAt: "2025-11-18",
    lastReportType: "jährliche Bestätigung",
    nextAnnualReviewDue: "2026-12-16",
    owners: [
      {
        firstName: "Maria", lastName: "Steiner", birthDate: "1979-06-21", birthPlace: "Graz",
        nationality: "Österreich", residenceCountry: "AT", type: "direkt", sharePct: 40, controlType: "Beteiligung (Kapital und Stimmrechte)",
      },
      {
        firstName: "Josef", lastName: "Steiner", birthDate: "1951-09-02", birthPlace: "Leoben",
        nationality: "Österreich", residenceCountry: "AT", type: "indirekt", sharePct: 35, controlType: "Kontrolle über obersten Rechtsträger (60 %)",
        viaEntity: "Steiner Beteiligungs GmbH", viaEntityRegNr: "FN 401118 m",
      },
    ],
    trustDeclared: false,
    reportingPerson: "Maria Steiner (Geschäftsführerin)",
    notes: ["Thomas Steiner mit exakt 25 % kein wirtschaftlicher Eigentümer (Schwelle: mehr als 25 %, § 2 Z 1 lit. a WiEReG)."],
  },
  {
    // Inkonsistent zum Firmenbuch: Treuhand nicht gemeldet, Registernummer abweichend, Geschäftsführung veraltet.
    companyId: "donauhandel",
    fn: "FN 598771 t",
    exempt: false,
    lastReportAt: "2025-02-27",
    lastReportType: "Änderungsmeldung",
    nextAnnualReviewDue: "2026-06-05",
    owners: [
      {
        firstName: "Andreas", lastName: "Kessler", birthDate: "1971-04-08", birthPlace: "unbekannt",
        nationality: "Zypern", residenceCountry: "CY", type: "indirekt", sharePct: 100, controlType: "Kontrolle über obersten Rechtsträger",
        viaEntity: "Meridian Holdings Ltd", viaEntityRegNr: "HE 412837",
      },
    ],
    trustDeclared: false,
    reportingPerson: "Petra Novak (Geschäftsführerin)",
    notes: [
      "Jährliche Überprüfung/Bestätigung 2026 nicht eingelangt (fällig 2026-06-05).",
      "Gemeldete Registernummer des obersten Rechtsträgers (HE 412837) weicht vom Firmenbuch (HE 412873) ab.",
      "Meldung vor Abschluss der Treuhandvereinbarung (12.03.2025) – keine Treuhandschaft gemeldet.",
    ],
  },
  {
    companyId: "gipfelcode",
    fn: "FN 612904 b",
    exempt: true,
    lastReportAt: "2025-06-12",
    lastReportType: "automatische Übernahme (§ 6)",
    owners: [
      { firstName: "Lena", lastName: "Mair", birthDate: "1993-08-14", birthPlace: "Innsbruck", nationality: "Österreich", residenceCountry: "AT", type: "direkt", sharePct: 50, controlType: "Beteiligung" },
      { firstName: "Jakob", lastName: "Pichler", birthDate: "1991-01-27", birthPlace: "Lienz", nationality: "Österreich", residenceCountry: "AT", type: "direkt", sharePct: 35, controlType: "Beteiligung" },
    ],
    trustDeclared: false,
    reportingPerson: "automatisch aus dem Firmenbuch",
  },
  {
    companyId: "traunmaschinen",
    fn: "FN 102938 s",
    exempt: false,
    lastReportAt: "2026-11-03",
    lastReportType: "Änderungsmeldung",
    nextAnnualReviewDue: "2027-04-14",
    owners: [
      {
        firstName: "Claudia", lastName: "Huemer", birthDate: "1971-02-09", birthPlace: "Steyr", nationality: "Österreich", residenceCountry: "AT",
        type: "indirekt", sharePct: 58, controlType: "Begünstigte der Privatstiftung", viaEntity: "Huemer Privatstiftung", viaEntityRegNr: "FN 189456 p",
      },
      {
        firstName: "Helmut", lastName: "Kastner", birthDate: "1958-03-22", birthPlace: "Linz", nationality: "Österreich", residenceCountry: "AT",
        type: "indirekt", sharePct: 58, controlType: "Mitglied des Stiftungsvorstands", viaEntity: "Huemer Privatstiftung", viaEntityRegNr: "FN 189456 p",
      },
    ],
    trustDeclared: false,
    reportingPerson: "Kanzlei Berger & Partner Steuerberatung GmbH (Parteienvertreter)",
    notes: ["Änderungsmeldung 03.11.2026: Dr. Helmut Kastner neuer Vorsitzender des Stiftungsvorstands der Huemer Privatstiftung."],
  },
];

// ---------------------------------------------------------------------------------------------
// Sanktions- und PEP-Liste (Mock)
// ---------------------------------------------------------------------------------------------
export const SANCTIONS_PEP_LIST: SanctionsPepEntry[] = [
  {
    id: "EU-MOCK-0417",
    name: "Andreas Keßler",
    aliases: ["Andrei Kessler", "A. Kesler"],
    birthDate: "1971-04-03",
    nationality: "Zypern",
    list: "EU-Sanktionsliste (Mock)",
    listedSince: "2023-02-25",
    remark: "Mock-Eintrag: Vermögenswerte einzufrieren; Bereitstellungsverbot. Abgleich nur mit Geburtsdatum und Ausweisdaten eindeutig.",
  },
  {
    id: "EU-MOCK-0932",
    name: "Nordwind Trading FZE",
    list: "EU-Sanktionsliste (Mock)",
    listedSince: "2024-06-24",
    remark: "Mock-Eintrag: juristische Person, Sitz Vereinigte Arabische Emirate.",
  },
  {
    id: "UN-MOCK-2210",
    name: "Karim Haddadi",
    birthDate: "1966-01-19",
    list: "UN-Sanktionsliste (Mock)",
    listedSince: "2019-08-02",
    remark: "Mock-Eintrag.",
  },
  {
    id: "PEP-MOCK-0051",
    name: "Gerhard Pölzl",
    birthDate: "1962-10-11",
    nationality: "Österreich",
    list: "PEP-Liste (Mock)",
    listedSince: "2020-01-01",
    remark: "Mock-Eintrag: politisch exponierte Person (Mitglied eines Landesorgans). Kein Ausschlussgrund – erhöhte Sorgfalt.",
  },
];

// ---------------------------------------------------------------------------------------------
// Zentrales Melderegister (Mock) – nur Personen mit Hauptwohnsitz in Österreich
// ---------------------------------------------------------------------------------------------
export const ZMR_PERSONS: ZmrPerson[] = [
  { name: "Maria Steiner", birthDate: "1979-06-21", birthPlace: "Graz", nationality: "Österreich", mainResidence: "Ragnitzstraße 20, 8047 Graz", registeredSince: "2011-04-01" },
  { name: "Josef Steiner", birthDate: "1951-09-02", birthPlace: "Leoben", nationality: "Österreich", mainResidence: "Mariatroster Straße 41, 8043 Graz", registeredSince: "1984-09-15" },
  { name: "Anna Steiner-Wolf", birthDate: "1982-12-05", birthPlace: "Graz", nationality: "Österreich", mainResidence: "Hauptplatz 7, 8700 Leoben", registeredSince: "2012-02-01" },
  // Thomas Steiner: seit 2022 Hauptwohnsitz in München → kein ZMR-Eintrag (bewusst, für die Demo).
  { name: "Viktor Lang", birthDate: "1984-11-30", birthPlace: "Bratislava", nationality: "Slowakei", mainResidence: "Dresdner Straße 189/4/12, 1200 Wien", registeredSince: "2026-09-28" },
  { name: "Petra Novak", birthDate: "1990-07-15", birthPlace: "Wien", nationality: "Österreich", mainResidence: "Brünner Straße 12/3, 1210 Wien", registeredSince: "2015-03-10" },
  { name: "Lena Mair", birthDate: "1993-08-14", birthPlace: "Innsbruck", nationality: "Österreich", mainResidence: "Höttinger Au 12, 6020 Innsbruck", registeredSince: "2019-10-01" },
  { name: "Jakob Pichler", birthDate: "1991-01-27", birthPlace: "Lienz", nationality: "Österreich", mainResidence: "Anichstraße 3, 6020 Innsbruck", registeredSince: "2016-09-01" },
  { name: "Sophie Gruber", birthDate: "1995-05-03", birthPlace: "Kufstein", nationality: "Österreich", mainResidence: "Rennweg 9, 6020 Innsbruck", registeredSince: "2021-01-15" },
  { name: "Claudia Huemer", birthDate: "1971-02-09", birthPlace: "Steyr", nationality: "Österreich", mainResidence: "Blumauergasse 4, 4400 Steyr", registeredSince: "1998-05-01" },
  { name: "Helmut Kastner", birthDate: "1958-03-22", birthPlace: "Linz", nationality: "Österreich", mainResidence: "Römerstraße 14, 4020 Linz", registeredSince: "1990-01-01" },
  { name: "Martin Eder", birthDate: "1976-10-18", birthPlace: "Wels", nationality: "Österreich", mainResidence: "Stadtplatz 22, 4400 Steyr", registeredSince: "2005-06-01" },
];

// ---------------------------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------------------------
const normFn = (fn: string) => fn.toLowerCase().replace(/^fn\s*/, "").replace(/\s+/g, "");

export function lookupFirmenbuch(fn: string): FirmenbuchEntry | undefined {
  const n = normFn(fn);
  return FIRMENBUCH.find((e) => normFn(e.fn) === n);
}

export function lookupFirmenbuchByCompany(companyId: string): FirmenbuchEntry | undefined {
  return FIRMENBUCH.find((e) => e.companyId === companyId);
}

export function lookupWiEReG(companyId: string): WiEReGEntry | undefined {
  return WIEREG_REGISTER.find((e) => e.companyId === companyId);
}

export function lookupZmr(name: string, birthDate?: string): ZmrPerson | undefined {
  const n = normalizeName(name);
  return ZMR_PERSONS.find((p) => normalizeName(p.name) === n && (!birthDate || p.birthDate === birthDate));
}

/** Normalisiert Namen für den Abgleich: Kleinschreibung, Umlaute/ß, Titel und Satzzeichen entfernt. */
export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(dr|mag|ing|di|dipl|prof|mba|msc|bsc)\b\.?\s*/g, "")
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function nameSimilarity(a: string, b: string): number {
  const x = normalizeName(a);
  const y = normalizeName(b);
  if (!x || !y) return 0;
  const sorted = (s: string) => s.split(" ").sort().join(" ");
  const d = Math.min(levenshtein(x, y), levenshtein(sorted(x), sorted(y)));
  return 1 - d / Math.max(x.length, y.length);
}

export type ScreeningHit = {
  entry: SanctionsPepEntry;
  matchedName: string;
  nameScore: number; // 0..1
  /** Gesamtübereinstimmung: Namensähnlichkeit gewichtet mit dem Geburtsdatumsabgleich. */
  matchScore: number; // 0..1
  birthDateMatch: "exakt" | "abweichend" | "nahe" | "unbekannt";
};

export type ScreeningResult = {
  status: "kein Treffer" | "möglicher Treffer" | "Treffer";
  hits: ScreeningHit[];
  note: string;
};

/**
 * Abgleich einer Person mit der (Mock-)Sanktions- und PEP-Liste.
 * Fuzzy-Namensvergleich (Umlaute/ß normalisiert, Levenshtein) plus Geburtsdatum.
 * Ein Treffer ist immer nur ein Hinweis – die Entscheidung trifft die Sachbearbeitung.
 */
export function screenPerson(name: string, birthDate?: string): ScreeningResult {
  const hits: ScreeningHit[] = [];
  for (const entry of SANCTIONS_PEP_LIST) {
    let best = { score: 0, name: entry.name };
    for (const n of [entry.name, ...(entry.aliases ?? [])]) {
      const s = nameSimilarity(name, n);
      if (s > best.score) best = { score: s, name: n };
    }
    if (best.score < 0.8) continue;
    let birthDateMatch: ScreeningHit["birthDateMatch"] = "unbekannt";
    if (birthDate && entry.birthDate) {
      if (birthDate === entry.birthDate) birthDateMatch = "exakt";
      else {
        const diffDays = Math.abs(Date.parse(birthDate) - Date.parse(entry.birthDate)) / 86_400_000;
        birthDateMatch = diffDays <= 31 ? "nahe" : "abweichend";
      }
    }
    if (birthDateMatch === "abweichend" && best.score < 1) continue;
    const dobFactor = { exakt: 1, nahe: 0.92, unbekannt: 0.95, abweichend: 0.8 }[birthDateMatch];
    hits.push({
      entry,
      matchedName: best.name,
      nameScore: Math.round(best.score * 100) / 100,
      matchScore: Math.round(best.score * dobFactor * 100) / 100,
      birthDateMatch,
    });
  }
  hits.sort((a, b) => b.matchScore - a.matchScore);
  const strong = hits.some((h) => h.nameScore >= 0.99 && h.birthDateMatch === "exakt");
  const status: ScreeningResult["status"] = strong ? "Treffer" : hits.length ? "möglicher Treffer" : "kein Treffer";
  const note =
    status === "kein Treffer"
      ? "Kein Eintrag auf den abgefragten Listen."
      : status === "Treffer"
        ? "Name und Geburtsdatum stimmen überein – sofortige manuelle Prüfung erforderlich."
        : `Ähnlicher Name auf ${hits[0].entry.list} (${hits[0].matchedName}, Ähnlichkeit ${Math.round(hits[0].matchScore * 100)} %, Geburtsdatum ${hits[0].birthDateMatch}). Identität über Ausweisdaten klären.`;
  return { status, hits, note };
}
