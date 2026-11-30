// Mock-Daten für Demo – alle Unternehmen, Personen, FN- und UID-Nummern sind frei erfunden.
// Die Daten entsprechen dem, was der Staat bereits weiß (Once-only-Prinzip); `sources` nennt das jeweilige Register.
// Konsistent mit src/data/registers.ts (Firmenbuch, WiEReG-Register, ZMR) und public/samples/*.pdf.
import type { Company } from "@/lib/types";

const STD_SOURCES: Record<string, string> = {
  name: "Firmenbuch",
  legalForm: "Firmenbuch",
  firmenbuchNr: "Firmenbuch",
  seat: "Firmenbuch",
  address: "Firmenbuch",
  founded: "Firmenbuch",
  managingDirectors: "Firmenbuch",
  shareholders: "Firmenbuch",
  balanceSheetEUR: "Firmenbuch",
  fiscalYearEnd: "Firmenbuch",
  uid: "Finanzamt",
  revenueEUR: "Finanzamt",
  exportsTo: "Finanzamt",
  employees: "ÖGK",
  oenace: "Statistik Austria",
  importsFrom: "Statistik Austria",
  intraEuDispatchesEUR: "Statistik Austria",
  intraEuArrivalsEUR: "Statistik Austria",
  beneficialOwners: "WiEReG-Register",
};

export const COMPANIES: Company[] = [
  // HERO – Steirischer Möbelhersteller. Stand der Register VOR der Anteilsabtretung vom 30.10.2026
  // (Firmenbuch-Eintragung beantragt am 04.11.2026, noch nicht vollzogen → siehe Gesellschaftsvertrag-PDF).
  {
    id: "alpenholz",
    name: "Alpenholz Möbel GmbH",
    legalForm: "GmbH",
    firmenbuchNr: "FN 287413 g",
    uid: "ATU63918274",
    seat: "Graz",
    address: "Puchstraße 112, 8020 Graz",
    founded: "2006-03-14",
    oenace: { code: "31.09", label: "Herstellung von sonstigen Möbeln" },
    employees: 85,
    revenueEUR: 14_200_000,
    balanceSheetEUR: 8_900_000,
    fiscalYearEnd: "12-31",
    exportsTo: ["DE", "IT", "CH"],
    importsFrom: ["BA", "HR", "BR"],
    intraEuDispatchesEUR: 5_100_000,
    intraEuArrivalsEUR: 1_400_000,
    activities: [
      "Holzverarbeitung",
      "Möbelherstellung (Massivholz)",
      "Import Schnittholz (Bosnien und Herzegowina, Kroatien)",
      "Import Tropenholz (Brasilien)",
      "Export Möbel (DE, IT, CH)",
      "Inverkehrbringen verpackter Waren (Möbelverpackungen)",
    ],
    managingDirectors: [
      { name: "Maria Steiner", birthDate: "1979-06-21", since: "2015-01-01" },
      { name: "Thomas Steiner", birthDate: "1988-03-12", since: "2024-07-01" },
    ],
    shareholders: [
      { name: "Maria Steiner", kind: "natürliche Person", birthDate: "1979-06-21", nationality: "Österreich", residence: "AT", sharePct: 40 },
      // Wohnsitz München – kein ZMR-Eintrag, daher Staatsangehörigkeit dem Staat nicht bekannt.
      { name: "Thomas Steiner", kind: "natürliche Person", birthDate: "1988-03-12", residence: "DE", sharePct: 25 },
      { name: "Steiner Beteiligungs GmbH", kind: "juristische Person", firmenbuchNr: "FN 401118 m", sharePct: 35 },
    ],
    sources: { ...STD_SOURCES },
  },

  // Auffällige Struktur für die Behörden-Demo: 100 % zypriotische Holding mit Treuhandvermerk, frischer GF-Wechsel.
  {
    id: "donauhandel",
    name: "Donau Handels GmbH",
    legalForm: "GmbH",
    firmenbuchNr: "FN 598771 t",
    uid: "ATU79413388",
    seat: "Wien",
    address: "Dresdner Straße 189/4/12, 1200 Wien",
    founded: "2024-05-08",
    oenace: { code: "46.90", label: "Großhandel ohne ausgeprägten Schwerpunkt" },
    employees: 3,
    revenueEUR: 2_100_000,
    balanceSheetEUR: 3_800_000,
    fiscalYearEnd: "12-31",
    exportsTo: ["HU", "SK", "RS", "TR"],
    importsFrom: ["CN", "AE"],
    intraEuDispatchesEUR: 640_000,
    intraEuArrivalsEUR: 0,
    activities: ["Großhandel Elektronikkomponenten", "Import aus Drittstaaten", "Re-Export in Drittstaaten"],
    managingDirectors: [{ name: "Viktor Lang", birthDate: "1984-11-30", since: "2026-10-02" }],
    shareholders: [
      {
        name: "Meridian Holdings Ltd",
        kind: "juristische Person",
        residence: "CY",
        firmenbuchNr: "HE 412873 (Registrar of Companies, Zypern)",
        sharePct: 100,
        controlNote: "Treuhand: Anteile werden laut Treuhandvereinbarung vom 12.03.2025 für einen nicht offengelegten Treugeber gehalten",
      },
    ],
    sources: { ...STD_SOURCES, shareholders: "Firmenbuch (Urkundensammlung)" },
  },

  // Tiroler Tech-Startup – alle Gesellschafter natürliche Personen → WiEReG-Meldebefreiung (§ 6 Abs. 2a).
  {
    id: "gipfelcode",
    name: "GipfelCode FlexCo",
    legalForm: "FlexCo",
    firmenbuchNr: "FN 612904 b",
    uid: "ATU80236615",
    seat: "Innsbruck",
    address: "Grabenweg 68, 6020 Innsbruck",
    founded: "2024-02-01",
    oenace: { code: "62.01", label: "Programmierungstätigkeiten" },
    employees: 12,
    revenueEUR: 1_450_000,
    balanceSheetEUR: 980_000,
    fiscalYearEnd: "12-31",
    exportsTo: ["DE", "CH"],
    importsFrom: [],
    intraEuDispatchesEUR: 0,
    intraEuArrivalsEUR: 0,
    activities: ["Softwareentwicklung (SaaS)", "IT-Dienstleistungen an Unternehmen in DE und CH"],
    managingDirectors: [
      { name: "Lena Mair", birthDate: "1993-08-14", since: "2024-02-01" },
      { name: "Jakob Pichler", birthDate: "1991-01-27", since: "2024-02-01" },
    ],
    shareholders: [
      { name: "Lena Mair", kind: "natürliche Person", birthDate: "1993-08-14", nationality: "Österreich", residence: "AT", sharePct: 50 },
      { name: "Jakob Pichler", kind: "natürliche Person", birthDate: "1991-01-27", nationality: "Österreich", residence: "AT", sharePct: 35 },
      { name: "Sophie Gruber", kind: "natürliche Person", birthDate: "1995-05-03", nationality: "Österreich", residence: "AT", sharePct: 15 },
    ],
    sources: { ...STD_SOURCES },
  },

  // Oberösterreichischer Maschinenbauer – über den Omnibus-Schwellen der CSRD (>1.000 AN und >450 Mio. €).
  {
    id: "traunmaschinen",
    name: "Traunviertler Maschinenbau AG",
    legalForm: "AG",
    firmenbuchNr: "FN 102938 s",
    uid: "ATU21457739",
    seat: "Steyr",
    address: "Ennser Straße 45, 4400 Steyr",
    founded: "1962-04-02",
    oenace: { code: "28.41", label: "Herstellung von Werkzeugmaschinen für die Metallbearbeitung" },
    employees: 1200,
    revenueEUR: 486_000_000,
    balanceSheetEUR: 412_000_000,
    fiscalYearEnd: "12-31",
    exportsTo: ["DE", "IT", "PL", "CZ", "US", "CN"],
    importsFrom: ["DE", "CZ", "CN"],
    intraEuDispatchesEUR: 210_000_000,
    intraEuArrivalsEUR: 95_000_000,
    activities: ["Maschinenbau", "Export Werkzeugmaschinen", "Inverkehrbringen verpackter Waren (Transportverpackungen)", "Service und Ersatzteile"],
    managingDirectors: [
      { name: "Dr. Claudia Huemer", birthDate: "1971-02-09", since: "2017-07-01" },
      { name: "Martin Eder", birthDate: "1976-10-18", since: "2021-01-01" },
    ],
    shareholders: [
      { name: "Huemer Privatstiftung", kind: "juristische Person", firmenbuchNr: "FN 189456 p", sharePct: 58 },
      { name: "OÖ Industrie Beteiligungs GmbH", kind: "juristische Person", firmenbuchNr: "FN 245678 b", sharePct: 27 },
      { name: "TMB Mitarbeiterbeteiligungs-Privatstiftung", kind: "juristische Person", firmenbuchNr: "FN 377120 k", sharePct: 15 },
    ],
    sources: { ...STD_SOURCES, shareholders: "Firmenbuch / Aktienbuch" },
  },
];

export function getCompany(id: string): Company | undefined {
  return COMPANIES.find((c) => c.id === id);
}
