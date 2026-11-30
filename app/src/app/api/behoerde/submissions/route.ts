import { connection, NextResponse } from "next/server";
import { listSubmissions } from "@/lib/store";
import { isReviewRunning, markReviewStarted, runReview } from "@/lib/review";
import { toQueueItem } from "@/app/behoerde/_lib/view";

/** Eingangskorb der Behörde (3-s-Polling). Sicherheitsnetz: ungeprüfte Einreichungen werden automatisch vorgeprüft. */
export async function GET() {
  await connection();
  const subs = await listSubmissions();
  for (const s of subs) {
    if (!s.review && (s.status === "eingereicht" || s.status === "in_pruefung") && !isReviewRunning(s.id)) {
      const ageMs = Date.now() - Date.parse(s.submittedAt);
      // Kurze Schonfrist: normalerweise stößt die Unternehmensseite die Prüfung selbst an.
      if (ageMs > 4_000) {
        void markReviewStarted(s.id).then(() => runReview(s.id)).catch((e) => console.error("[queue] Auto-Review fehlgeschlagen", e));
      }
    }
  }
  return NextResponse.json({ items: subs.map((s) => toQueueItem(s, isReviewRunning(s.id))), at: new Date().toISOString() });
}
