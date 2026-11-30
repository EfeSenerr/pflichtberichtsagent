import { NextResponse } from "next/server";
import { reindex } from "@/lib/search";

/** Rebuilds the Azure AI Search index (RIS excerpts + duty catalogue). Needs x-admin-token outside of dev. */
export async function POST(req: Request) {
  const token = process.env.ADMIN_TOKEN;
  if (process.env.NODE_ENV === "production" && (!token || req.headers.get("x-admin-token") !== token)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await reindex()) });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
