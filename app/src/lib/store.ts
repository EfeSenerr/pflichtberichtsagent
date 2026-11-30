import "server-only";
import { promises as fs } from "fs";
import path from "path";
import type { Submission, SubmissionStatus } from "./types";
import { SEED_SUBMISSIONS } from "@/data/seed-submissions";
import * as cosmos from "./store-cosmos";

// Persistence: DATA_BACKEND=cosmos → Azure Cosmos DB (serverless, Entra auth); default → JSON file (local demo).
export const DATA_BACKEND: "cosmos" | "json" = cosmos.COSMOS_ENABLED ? "cosmos" : "json";
const FILE = path.join(process.cwd(), ".data", "submissions.json");

const seeds = (): Submission[] => structuredClone(SEED_SUBMISSIONS);

async function readAll(): Promise<Submission[]> {
  let raw: string;
  try {
    raw = await fs.readFile(FILE, "utf8");
  } catch (e) {
    // First start (or file deleted): seed the demo queue so the Behörden-Eingangskorb "lebt".
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      const initial = seeds();
      await writeAll(initial);
      return initial;
    }
    return [];
  }
  try {
    return JSON.parse(raw) as Submission[];
  } catch {
    return [];
  }
}

async function writeAll(items: Submission[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const json = JSON.stringify(items, null, 2);
  // Write-then-rename so concurrent readers (3-s polling) never see a half-written file.
  const tmp = `${FILE}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tmp, json, "utf8");
    await fs.rename(tmp, FILE);
  } catch {
    await fs.rm(tmp, { force: true }).catch(() => {});
    await fs.writeFile(FILE, json, "utf8");
  }
}

export async function listSubmissions(filter?: { companyId?: string }): Promise<Submission[]> {
  const all = DATA_BACKEND === "cosmos" ? await cosmos.listAll(seeds) : await readAll();
  return all
    .filter((s) => !filter?.companyId || s.companyId === filter.companyId)
    .sort((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt));
}

export async function getSubmission(id: string): Promise<Submission | undefined> {
  if (DATA_BACKEND === "cosmos") return cosmos.get(id);
  return (await readAll()).find((s) => s.id === id);
}

export async function saveSubmission(sub: Submission): Promise<Submission> {
  if (DATA_BACKEND === "cosmos") return cosmos.upsert(sub);
  const all = await readAll();
  const i = all.findIndex((s) => s.id === sub.id);
  if (i >= 0) all[i] = sub;
  else all.push(sub);
  await writeAll(all);
  return sub;
}

export async function updateSubmission(id: string, patch: (s: Submission) => Submission): Promise<Submission | undefined> {
  const s = await getSubmission(id);
  if (!s) return undefined;
  return saveSubmission(patch(s));
}

export async function nextSubmissionId(prefix: string): Promise<string> {
  const n = (DATA_BACKEND === "cosmos" ? await cosmos.count(seeds) : (await readAll()).length) + 120; // looks like a running system
  return `${prefix}-${new Date().getFullYear()}-${String(n).padStart(6, "0")}`;
}

export function transition(s: Submission, status: SubmissionStatus, note: string, actor: string): Submission {
  return { ...s, status, history: [...s.history, { at: new Date().toISOString(), status, note, actor }] };
}

/** Demo reset: restores the seed submissions (historic cases incl. Donau Handels GmbH). */
export async function resetStore() {
  if (DATA_BACKEND === "cosmos") return cosmos.reset(seeds());
  await writeAll(seeds());
}
