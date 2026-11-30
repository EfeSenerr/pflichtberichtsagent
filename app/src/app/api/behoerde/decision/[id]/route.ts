import { NextResponse } from "next/server";
import { getSubmission, transition, updateSubmission } from "@/lib/store";
import type { Decision, SubmissionStatus } from "@/lib/types";
import { OFFICER } from "@/app/behoerde/_lib/view";

const ACTIONS: Record<string, { action: Decision["action"]; status: SubmissionStatus; label: string }> = {
  genehmigen: { action: "genehmigen", status: "genehmigt", label: "Genehmigt" },
  "rückfrage": { action: "rückfrage", status: "rueckfrage", label: "Rückfrage an Unternehmen" },
  rueckfrage: { action: "rückfrage", status: "rueckfrage", label: "Rückfrage an Unternehmen" },
  ablehnen: { action: "ablehnen", status: "abgelehnt", label: "Abgelehnt" },
};

/** Entscheidung der Sachbearbeitung (Human-in-the-loop). Die KI empfiehlt nur. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  let body: { action?: string; comment?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Ungültiger Request-Body" }, { status: 400 });
  }
  const spec = ACTIONS[String(body.action ?? "").toLowerCase()];
  if (!spec) return NextResponse.json({ error: "action muss genehmigen, rückfrage oder ablehnen sein" }, { status: 400 });
  const comment = String(body.comment ?? "").trim();
  if (spec.action !== "genehmigen" && !comment) {
    return NextResponse.json({ error: "Für Rückfrage und Ablehnung ist eine Begründung erforderlich." }, { status: 400 });
  }
  const sub = await getSubmission(id);
  if (!sub) return NextResponse.json({ error: `Einreichung ${id} nicht gefunden` }, { status: 404 });

  const at = new Date().toISOString();
  const decision: Decision = { by: OFFICER.name, action: spec.action, comment: comment || "Ohne Anmerkung genehmigt.", at };
  const saved = await updateSubmission(id, (s) => {
    const t = transition(s, spec.status, comment ? `${spec.label}: ${comment}` : spec.label, OFFICER.name);
    return { ...t, decision };
  });
  return NextResponse.json({ ok: true, submission: saved });
}
