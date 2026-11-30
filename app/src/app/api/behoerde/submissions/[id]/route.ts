import { connection, NextResponse } from "next/server";
import { getSubmission } from "@/lib/store";
import { buildComparison, isReviewRunning } from "@/lib/review";
import { getForm } from "@/data/forms";
import { toQueueItem } from "@/app/behoerde/_lib/view";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  const sub = await getSubmission(id);
  if (!sub) return NextResponse.json({ error: `Einreichung ${id} nicht gefunden` }, { status: 404 });
  const reviewRunning = isReviewRunning(id) || (!sub.review && sub.status !== "genehmigt" && sub.status !== "abgelehnt");
  return NextResponse.json({ submission: sub, item: toQueueItem(sub, reviewRunning), form: getForm(sub.formId) ?? null, comparison: buildComparison(sub), reviewRunning });
}
