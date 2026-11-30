import "server-only";
import { CosmosClient, type Container } from "@azure/cosmos";
import { DefaultAzureCredential } from "@azure/identity";
import type { Submission } from "./types";

// Azure Cosmos DB for NoSQL (serverless). Keyless: Entra ID via managed identity (ACA) or az login (local).
// Container "submissions", partition key /id. Cosmos system props (_rid, _etag, …) are stripped on read.
const ENDPOINT = process.env.COSMOS_ENDPOINT ?? "";
const DB = process.env.COSMOS_DATABASE ?? "pflichtbericht";
const CONTAINER = process.env.COSMOS_CONTAINER ?? "submissions";

export const COSMOS_ENABLED = process.env.DATA_BACKEND === "cosmos" && !!ENDPOINT;

let container: Container | null = null;
function c(): Container {
  if (container) return container;
  const client = new CosmosClient({ endpoint: ENDPOINT, aadCredentials: new DefaultAzureCredential() });
  container = client.database(DB).container(CONTAINER);
  return container;
}

const clean = (doc: Record<string, unknown>): Submission => {
  const out = { ...doc };
  for (const k of Object.keys(out)) if (k.startsWith("_")) delete out[k];
  return out as unknown as Submission;
};

let seeded = false;
async function ensureSeeded(seeds: () => Submission[]) {
  if (seeded) return;
  const { resources } = await c().items.query<number>("SELECT VALUE COUNT(1) FROM c").fetchAll();
  if ((resources[0] ?? 0) === 0) await Promise.all(seeds().map((s) => c().items.upsert(s)));
  seeded = true;
}

export async function listAll(seeds: () => Submission[]): Promise<Submission[]> {
  await ensureSeeded(seeds);
  const { resources } = await c().items.readAll<Record<string, unknown> & { id: string }>().fetchAll();
  return resources.map(clean);
}

export async function count(seeds: () => Submission[]): Promise<number> {
  await ensureSeeded(seeds);
  const { resources } = await c().items.query<number>("SELECT VALUE COUNT(1) FROM c").fetchAll();
  return resources[0] ?? 0;
}

export async function get(id: string): Promise<Submission | undefined> {
  try {
    const { resource } = await c().item(id, id).read<Record<string, unknown> & { id: string }>();
    return resource ? clean(resource) : undefined;
  } catch (e) {
    if ((e as { code?: number }).code === 404) return undefined;
    throw e;
  }
}

export async function upsert(sub: Submission): Promise<Submission> {
  await c().items.upsert(sub);
  return sub;
}

export async function reset(seeds: Submission[]) {
  const { resources } = await c().items.query<{ id: string }>("SELECT c.id FROM c").fetchAll();
  await Promise.all(resources.map((r) => c().item(r.id, r.id).delete()));
  await Promise.all(seeds.map((s) => c().items.upsert(s)));
  seeded = true;
}
