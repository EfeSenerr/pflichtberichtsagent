import { NextResponse } from "next/server";
import { getSubmission } from "@/lib/store";
import { draftRueckfrage } from "@/lib/review";

/** KI-Entwurf eines Rückfrage-Texts (gpt-6-luna) – wird von der Sachbearbeitung geprüft und angepasst. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sub = await getSubmission(id);
  if (!sub) return NextResponse.json({ error: `Einreichung ${id} nicht gefunden` }, { status: 404 });
  const draft = await draftRueckfrage(sub);
  return NextResponse.json(draft);
}
