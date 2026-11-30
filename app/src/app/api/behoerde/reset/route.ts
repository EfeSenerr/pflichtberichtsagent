import { NextResponse } from "next/server";
import { resetStore, listSubmissions } from "@/lib/store";

/** Demo-Helfer: stellt die Ausgangslage (Seed-Einreichungen) wieder her. */
export async function POST() {
  await resetStore();
  const items = await listSubmissions();
  return NextResponse.json({ ok: true, count: items.length });
}
