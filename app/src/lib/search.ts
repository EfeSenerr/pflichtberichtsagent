import "server-only";
import { DefaultAzureCredential, getBearerTokenProvider } from "@azure/identity";
import { LEGAL_EXCERPTS, searchLegal } from "@/data/legal";
import { DUTIES } from "@/data/duties";
import { llm } from "./llm";

// Retrieval over RIS legal excerpts + the duty catalogue.
// SEARCH_BACKEND=aisearch → Azure AI Search (hybrid: BM25 + vector on text-embedding-3-large + semantic ranker).
// Anything else (demo default) → in-memory BM25 from src/data/legal. AI Search errors fall back to BM25.

export type LawHit = {
  id: string;
  kind: "gesetz" | "pflicht";
  citation: string; // "§ 5 WiEReG"
  title: string;
  text: string;
  url: string;
  score: number;
};

const SEARCH_ENDPOINT = process.env.AZURE_SEARCH_ENDPOINT ?? "";
const INDEX = process.env.AZURE_SEARCH_INDEX ?? "rechtswissen";
const EMBEDDING_MODEL = process.env.MODEL_EMBEDDING ?? "text-embedding-3-large";
const API = "2024-07-01";

export const SEARCH_BACKEND: "aisearch" | "bm25" =
  process.env.SEARCH_BACKEND === "aisearch" && SEARCH_ENDPOINT ? "aisearch" : "bm25";

let token: (() => Promise<string>) | null = null;
const searchToken = () => (token ??= getBearerTokenProvider(new DefaultAzureCredential(), "https://search.azure.com/.default"))();

async function searchFetch(path: string, init: RequestInit = {}) {
  const res = await fetch(`${SEARCH_ENDPOINT.replace(/\/$/, "")}${path}${path.includes("?") ? "&" : "?"}api-version=${API}`, {
    ...init,
    headers: { "content-type": "application/json", authorization: `Bearer ${await searchToken()}`, ...init.headers },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`AI Search ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.status === 204 ? null : res.json();
}

async function embed(texts: string[]): Promise<number[][]> {
  const r = await llm().embeddings.create({ model: EMBEDDING_MODEL, input: texts });
  return r.data.map((d) => d.embedding);
}

function bm25(query: string, k: number): LawHit[] {
  return searchLegal(query, k).map((h) => ({
    id: h.id,
    kind: "gesetz",
    citation: `${h.paragraph} ${h.law}`,
    title: h.title,
    text: h.text,
    url: h.url,
    score: h.score,
  }));
}

type IndexDoc = { id: string; kind: LawHit["kind"]; citation: string; law: string; title: string; text: string; url: string };

export async function searchLaw(query: string, k = 3): Promise<{ hits: LawHit[]; backend: "aisearch" | "bm25" }> {
  if (SEARCH_BACKEND !== "aisearch") return { hits: bm25(query, k), backend: "bm25" };
  try {
    const [vector] = await embed([query]);
    const res = (await searchFetch(`/indexes/${INDEX}/docs/search`, {
      method: "POST",
      body: JSON.stringify({
        search: query,
        top: k,
        select: "id,kind,citation,title,text,url",
        queryType: "semantic",
        semanticConfiguration: "default",
        vectorQueries: [{ kind: "vector", vector, fields: "contentVector", k: 20 }],
      }),
    })) as { value: (IndexDoc & { "@search.score": number; "@search.rerankerScore"?: number })[] };
    const hits = res.value.map((d) => ({
      id: d.id,
      kind: d.kind,
      citation: d.citation,
      title: d.title,
      text: d.text,
      url: d.url,
      score: Math.round((d["@search.rerankerScore"] ?? d["@search.score"]) * 100) / 100,
    }));
    return { hits, backend: "aisearch" };
  } catch (e) {
    console.error("[search] AI Search failed, falling back to BM25:", (e as Error).message);
    return { hits: bm25(query, k), backend: "bm25" };
  }
}

/** All documents that go into the index: RIS excerpts + duty catalogue entries. */
function corpus(): IndexDoc[] {
  const laws: IndexDoc[] = LEGAL_EXCERPTS.map((e) => ({
    id: `gesetz-${e.id}`,
    kind: "gesetz",
    citation: `${e.paragraph} ${e.law}`,
    law: e.law,
    title: e.title,
    text: e.text,
    url: e.url,
  }));
  const duties: IndexDoc[] = DUTIES.map((d) => ({
    id: `pflicht-${d.id}`,
    kind: "pflicht",
    citation: d.legalBasis,
    law: d.legalBasis.split(" ").pop() ?? "",
    title: d.title,
    text: [d.summary, `Zuständig: ${d.authority}.`, `Frist: ${d.deadline}.`, `Gilt für: ${d.appliesWhen}.`, d.exemptionsNote ?? ""].join(" ").trim(),
    url: d.risUrl ?? d.eurLexUrl ?? "",
  }));
  return [...laws, ...duties];
}

/** (Re)creates the index and uploads all documents with embeddings. Idempotent. */
export async function reindex(): Promise<{ index: string; documents: number }> {
  if (!SEARCH_ENDPOINT) throw new Error("AZURE_SEARCH_ENDPOINT not set");
  const de = "de.microsoft";
  await searchFetch(`/indexes/${INDEX}`, {
    method: "PUT",
    body: JSON.stringify({
      name: INDEX,
      fields: [
        { name: "id", type: "Edm.String", key: true, filterable: true },
        { name: "kind", type: "Edm.String", filterable: true, facetable: true },
        { name: "citation", type: "Edm.String", searchable: true, analyzer: de },
        { name: "law", type: "Edm.String", searchable: true, filterable: true },
        { name: "title", type: "Edm.String", searchable: true, analyzer: de },
        { name: "text", type: "Edm.String", searchable: true, analyzer: de },
        { name: "url", type: "Edm.String", retrievable: true },
        { name: "contentVector", type: "Collection(Edm.Single)", searchable: true, retrievable: false, dimensions: 3072, vectorSearchProfile: "hnsw" },
      ],
      vectorSearch: {
        algorithms: [{ name: "hnsw-algo", kind: "hnsw" }],
        profiles: [{ name: "hnsw", algorithm: "hnsw-algo" }],
      },
      semantic: {
        configurations: [
          {
            name: "default",
            prioritizedFields: {
              titleField: { fieldName: "title" },
              prioritizedContentFields: [{ fieldName: "text" }],
              prioritizedKeywordsFields: [{ fieldName: "citation" }, { fieldName: "law" }],
            },
          },
        ],
      },
    }),
    headers: { prefer: "return=minimal" },
  });
  const docs = corpus();
  const vectors = await embed(docs.map((d) => `${d.citation} – ${d.title}\n${d.text}`.slice(0, 8000)));
  await searchFetch(`/indexes/${INDEX}/docs/index`, {
    method: "POST",
    body: JSON.stringify({ value: docs.map((d, i) => ({ "@search.action": "mergeOrUpload", ...d, contentVector: vectors[i] })) }),
  });
  return { index: INDEX, documents: docs.length };
}
