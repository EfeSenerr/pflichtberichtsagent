import "server-only";
import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { llm, MODELS } from "@/lib/llm";

// Uploaded documents (demo: local files under .data/uploads; production: Blob Storage + Document Intelligence).
const DIR = path.join(process.cwd(), ".data", "uploads");

export type DocShareholder = {
  name: string;
  kind: "natürliche Person" | "juristische Person";
  birth_date: string | null;
  birth_place: string | null;
  nationality: string | null;
  residence_country: string | null;
  id_type: string | null;
  id_number: string | null;
  firmenbuch_nr: string | null;
  share_pct: number;
};

export type DocFacts = {
  document_type: string;
  company_name: string | null;
  firmenbuch_nr: string | null;
  notary: string | null;
  date_of_change: string | null;
  shareholders_before: { name: string; share_pct: number }[];
  shareholders_after: DocShareholder[];
  trust_or_syndicate: boolean;
  summary: string;
  evidence: { fact: string; quote: string; page: number }[];
};

export type DocMeta = { id: string; filename: string; size: number; uploadedAt: string };

const nullable = (type: string) => ({ type: [type, "null"] });
const FACTS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["document_type", "company_name", "firmenbuch_nr", "notary", "date_of_change", "shareholders_before", "shareholders_after", "trust_or_syndicate", "summary", "evidence"],
  properties: {
    document_type: { type: "string", description: "z. B. Gesellschaftsvertrag mit Nachtrag (Abtretungsvertrag)" },
    company_name: nullable("string"),
    firmenbuch_nr: nullable("string"),
    notary: nullable("string"),
    date_of_change: { type: ["string", "null"], description: "Wirksamkeitsdatum der letzten Änderung der Beteiligungsverhältnisse, ISO YYYY-MM-DD" },
    shareholders_before: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["name", "share_pct"], properties: { name: { type: "string" }, share_pct: { type: "number" } } },
    },
    shareholders_after: {
      type: "array",
      description: "Aktueller Stand nach der letzten Änderung",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "kind", "birth_date", "birth_place", "nationality", "residence_country", "id_type", "id_number", "firmenbuch_nr", "share_pct"],
        properties: {
          name: { type: "string" },
          kind: { type: "string", enum: ["natürliche Person", "juristische Person"] },
          birth_date: { type: ["string", "null"], description: "ISO YYYY-MM-DD" },
          birth_place: nullable("string"),
          nationality: nullable("string"),
          residence_country: { type: ["string", "null"], description: "Land des Wohnsitzes auf Deutsch, z. B. Deutschland" },
          id_type: { type: ["string", "null"], description: "Reisepass oder Personalausweis" },
          id_number: nullable("string"),
          firmenbuch_nr: nullable("string"),
          share_pct: { type: "number" },
        },
      },
    },
    trust_or_syndicate: { type: "boolean", description: "true, wenn Treuhand- oder Syndikatsvereinbarungen bestehen" },
    summary: { type: "string", description: "Ein Satz, was das Dokument für die WiEReG-Meldung bedeutet" },
    evidence: {
      type: "array",
      description: "Höchstens 4 kurze wörtliche Belegstellen",
      items: { type: "object", additionalProperties: false, required: ["fact", "quote", "page"], properties: { fact: { type: "string" }, quote: { type: "string" }, page: { type: "number" } } },
    },
  },
} as const;

/** Facts of the demo sample (used in mock mode and as offline fallback for the sample file). */
export const SAMPLE_FACTS: DocFacts = {
  document_type: "Gesellschaftsvertrag (Notariatsakt) mit Nachtrag – Abtretungsvertrag",
  company_name: "Alpenholz Möbel GmbH",
  firmenbuch_nr: "FN 287413 g",
  notary: "Dr. Elisabeth Raffler, öffentliche Notarin, Graz",
  date_of_change: "2026-10-30",
  shareholders_before: [
    { name: "Maria Steiner", share_pct: 40 },
    { name: "Thomas Steiner", share_pct: 25 },
    { name: "Steiner Beteiligungs GmbH", share_pct: 35 },
  ],
  shareholders_after: [
    { name: "Maria Steiner", kind: "natürliche Person", birth_date: "1979-06-21", birth_place: null, nationality: null, residence_country: "Österreich", id_type: null, id_number: null, firmenbuch_nr: null, share_pct: 35 },
    { name: "Thomas Steiner", kind: "natürliche Person", birth_date: "1988-03-12", birth_place: "Graz", nationality: "Österreich", residence_country: "Deutschland", id_type: "Reisepass", id_number: "P 4718293", firmenbuch_nr: null, share_pct: 30 },
    { name: "Steiner Beteiligungs GmbH", kind: "juristische Person", birth_date: null, birth_place: null, nationality: null, residence_country: null, id_type: null, id_number: null, firmenbuch_nr: "FN 401118 m", share_pct: 35 },
  ],
  trust_or_syndicate: false,
  summary: "Maria Steiner hat am 30.10.2026 5 % an Thomas Steiner abgetreten; neue Verteilung 35 / 30 / 35 % – Thomas Steiner wird wirtschaftlicher Eigentümer (> 25 %).",
  evidence: [
    { fact: "Abtretung 5 %", quote: "einen Teilgeschäftsanteil entsprechend einer Stammeinlage von EUR 5.000,– (5 %) an Herrn Thomas Steiner ab", page: 2 },
    { fact: "Wirksamkeit", quote: "Die Abtretung wird mit Unterfertigung dieses Notariatsaktes, sohin am 30.10.2026, wirksam.", page: 2 },
    { fact: "Daten Thomas Steiner", quote: "geboren am 12.03.1988 in Graz, Staatsangehörigkeit: Österreich, wohnhaft Leopoldstraße 58, 80802 München, Deutschland, ausgewiesen durch Reisepass der Republik Österreich Nr. P 4718293", page: 2 },
    { fact: "Keine Treuhand", quote: "Treuhand- oder Syndikatsvereinbarungen bestehen nicht.", page: 2 },
  ],
};

const pending = new Map<string, Promise<DocFacts>>();

async function readMeta(id: string): Promise<DocMeta | undefined> {
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, `${id}.json`), "utf8")) as DocMeta;
  } catch {
    return undefined;
  }
}

export async function getDocMeta(id: string) {
  return readMeta(id);
}

export async function saveUpload(buf: Buffer, filename: string): Promise<DocMeta> {
  const id = createHash("sha256").update(buf).digest("hex").slice(0, 16);
  await fs.mkdir(DIR, { recursive: true });
  const meta: DocMeta = { id, filename, size: buf.length, uploadedAt: new Date().toISOString() };
  await fs.writeFile(path.join(DIR, `${id}.pdf`), buf);
  await fs.writeFile(path.join(DIR, `${id}.json`), JSON.stringify(meta), "utf8");
  return meta;
}

const isSample = (meta?: DocMeta) => !!meta && /gesellschaftsvertrag.*alpenholz/i.test(meta.filename);

async function extract(id: string): Promise<DocFacts> {
  const cacheFile = path.join(DIR, `${id}.facts.json`);
  try {
    return JSON.parse(await fs.readFile(cacheFile, "utf8")) as DocFacts;
  } catch {
    /* not cached yet */
  }
  const meta = await readMeta(id);
  if (!meta) throw new Error("Dokument nicht gefunden");
  const b64 = (await fs.readFile(path.join(DIR, `${id}.pdf`))).toString("base64");
  const res = await llm().responses.create({
    model: MODELS.fast,
    reasoning: { effort: "low" },
    instructions:
      "Du extrahierst Fakten aus österreichischen Gesellschaftsurkunden für eine Meldung an das Register der wirtschaftlichen Eigentümer (WiEReG). Antworte nur mit Daten, die im Dokument stehen; Unbekanntes = null. Bei Nachträgen gilt der Stand nach der letzten Änderung.",
    input: [
      {
        role: "user",
        content: [
          { type: "input_file", filename: meta.filename, file_data: `data:application/pdf;base64,${b64}` },
          { type: "input_text", text: "Extrahiere die Beteiligungsverhältnisse vor und nach der letzten Änderung sowie Personendaten der Gesellschafter." },
        ],
      },
    ],
    text: { format: { type: "json_schema", name: "doc_facts", schema: FACTS_SCHEMA as unknown as Record<string, unknown>, strict: true } },
  });
  const facts = JSON.parse(res.output_text) as DocFacts;
  await fs.writeFile(cacheFile, JSON.stringify(facts, null, 2), "utf8");
  return facts;
}

/** Starts (or joins) extraction for a document. Extraction begins at upload so the chat turn is fast. */
export function getFacts(id: string, opts: { mock?: boolean } = {}): Promise<DocFacts> {
  if (opts.mock) return readMeta(id).then((m) => (isSample(m) || !m ? SAMPLE_FACTS : { ...SAMPLE_FACTS, document_type: `${m.filename} (Demo-Auswertung)` }));
  let p = pending.get(id);
  if (!p) {
    p = extract(id).catch(async (e) => {
      pending.delete(id);
      const meta = await readMeta(id);
      if (isSample(meta)) return SAMPLE_FACTS;
      throw e;
    });
    pending.set(id, p);
  }
  return p;
}
