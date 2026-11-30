import { promises as fs } from "node:fs";
import path from "node:path";
import { connection, NextResponse } from "next/server";
import { llm, MOCK_MODE, MODELS } from "@/lib/llm";
import { duplicateFields, dutyBurdens, staticProposals, type Proposal, type ProposalSet } from "@/app/behoerde/_lib/dereg";

export const maxDuration = 180;

const CACHE = path.join(process.cwd(), ".data", "dereg-proposals.json");
const KINDS = ["Zusammenlegen", "Once-only", "Schwellenwert", "Automatisieren", "Streichen"] as const;

async function readCache(): Promise<ProposalSet | null> {
  try {
    return JSON.parse(await fs.readFile(CACHE, "utf8")) as ProposalSet;
  } catch {
    return null;
  }
}

export async function GET() {
  await connection();
  return NextResponse.json((await readCache()) ?? staticProposals());
}

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["proposals"],
  properties: {
    proposals: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "kind", "description", "duties", "impactShare", "legalBasis"],
        properties: {
          title: { type: "string" },
          kind: { type: "string", enum: [...KINDS] },
          description: { type: "string" },
          duties: { type: "array", items: { type: "string" } },
          impactShare: {
            type: "array",
            description: "Je betroffener Pflicht der geschätzte Anteil (0–1) der Belastung, der wegfällt",
            items: { type: "object", additionalProperties: false, required: ["dutyId", "share"], properties: { dutyId: { type: "string" }, share: { type: "number" } } },
          },
          legalBasis: { type: "string" },
        },
      },
    },
  },
} as const;

export async function POST() {
  if (MOCK_MODE) return NextResponse.json(staticProposals());
  const burdens = dutyBurdens();
  const catalogue = burdens.map((d) => ({
    id: d.id,
    pflicht: d.shortTitle,
    behoerde: d.authority,
    rechtsgrundlage: d.legalBasis,
    rhythmus: d.frequency,
    minutenJeMeldung: d.estMinutes,
    einreichungenProJahr: d.filings,
    belastungEURProJahr: d.burdenEUR,
    ausnahmen: d.exemptionsNote ?? "",
  }));
  const dups = duplicateFields().map((f) => ({ datenfeld: f.label, primaerquelle: f.primary, pflichten: f.duties, onceOnlyPotenzialEUR: f.potentialEUR }));
  try {
    const r = await llm().responses.create({
      model: MODELS.reasoning,
      reasoning: { effort: "medium" },
      input: [
        {
          role: "system",
          content:
            "Du unterstützt das Staatssekretariat für Deregulierung der Republik Österreich. Erstelle aus dem Pflichtenkatalog 6 konkrete, rechtlich fundierte und politisch neutrale Vereinfachungsvorschläge (z. B. Pflichten zusammenlegen, Once-only-Datenübernahme zwischen Behörden, Schwellenwerte anheben, Meldungen automatisieren). Nutze nur Pflichten-IDs aus dem Katalog. Schätze die Entlastung je Pflicht als Anteil der angegebenen Jahresbelastung (konservativ, realistisch). Nenne die zu ändernde Rechtsgrundlage. Österreichisches Deutsch, sachlich, je Beschreibung höchstens 2 Sätze.",
        },
        { role: "user", content: JSON.stringify({ katalog: catalogue, doppelabfragen: dups }) },
      ],
      text: { format: { type: "json_schema", name: "vereinfachungsvorschlaege", schema, strict: true } },
    });
    const parsed = JSON.parse(r.output_text) as {
      proposals: (Omit<Proposal, "impactEUR"> & { impactShare: { dutyId: string; share: number }[] })[];
    };
    const valid = new Set(burdens.map((d) => d.id));
    const proposals: Proposal[] = parsed.proposals.map((p) => ({
      title: p.title,
      kind: p.kind,
      description: p.description,
      legalBasis: p.legalBasis,
      duties: p.duties.filter((id) => valid.has(id)),
      impactEUR: Math.round(
        p.impactShare.reduce((s, x) => s + (burdens.find((d) => d.id === x.dutyId)?.burdenEUR ?? 0) * Math.min(Math.max(x.share, 0), 0.9), 0),
      ),
    }));
    const set: ProposalSet = { proposals: proposals.sort((a, b) => b.impactEUR - a.impactEUR), model: `${MODELS.reasoning} (Azure AI Foundry)`, at: new Date().toISOString(), mode: "llm" };
    await fs.mkdir(path.dirname(CACHE), { recursive: true });
    await fs.writeFile(CACHE, JSON.stringify(set, null, 2), "utf8");
    return NextResponse.json(set);
  } catch (e) {
    console.error("Vorschläge fehlgeschlagen", e);
    return NextResponse.json((await readCache()) ?? staticProposals());
  }
}
