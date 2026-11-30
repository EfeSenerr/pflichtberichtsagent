import { after, NextResponse } from "next/server";
import { getSubmission } from "@/lib/store";
import { isReviewRunning, markReviewStarted, runReview } from "@/lib/review";
import { toQueueItem } from "@/app/behoerde/_lib/view";

export const maxDuration = 120;

/**
 * Startet die KI-Vorprüfung einer Einreichung.
 * Standard: antwortet sofort (202) und prüft im Hintergrund – die Unternehmensseite ruft das fire-and-forget auf.
 * `?wait=1` wartet auf das Ergebnis (Tests, „Erneut prüfen“).
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sub = await getSubmission(id);
  if (!sub) return NextResponse.json({ error: `Einreichung ${id} nicht gefunden` }, { status: 404 });

  const wait = new URL(req.url).searchParams.get("wait") === "1";
  if (!isReviewRunning(id)) await markReviewStarted(id);
  const job = runReview(id);

  if (wait) {
    const done = await job;
    return NextResponse.json({ ok: true, submission: done, item: done ? toQueueItem(done) : null });
  }
  after(() => job.then(() => undefined).catch((e) => console.error("[review] Hintergrundprüfung fehlgeschlagen", e)));
  const current = await getSubmission(id);
  return NextResponse.json({ ok: true, started: true, item: current ? toQueueItem(current, true) : null }, { status: 202 });
}
