"use client";

import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CornerUpLeft, Loader2, Sparkles, X } from "lucide-react";
import type { AiReview, Decision, Submission } from "@/lib/types";
import { OFFICER } from "@/app/behoerde/_lib/view";
import { fmtDateTime } from "./format";
import { AiTag } from "./ui";

type Action = "genehmigen" | "rueckfrage" | "ablehnen";

const ACTIONS: { id: Action; label: string; verb: string; Icon: typeof Check; tone: string; active: string }[] = [
  { id: "genehmigen", label: "Genehmigen", verb: "genehmigen", Icon: Check, tone: "text-ok", active: "border-ok bg-ok-soft text-ok ring-1 ring-ok" },
  { id: "rueckfrage", label: "Rückfrage", verb: "Rückfrage senden", Icon: CornerUpLeft, tone: "text-warn", active: "border-warn bg-warn-soft text-warn ring-1 ring-warn" },
  { id: "ablehnen", label: "Ablehnen", verb: "ablehnen", Icon: X, tone: "text-crit", active: "border-crit bg-crit-soft text-crit ring-1 ring-crit" },
];

const DECIDED: Record<Decision["action"], { label: string; cls: string; Icon: typeof Check }> = {
  genehmigen: { label: "Genehmigt", cls: "bg-ok-soft text-ok", Icon: Check },
  "rückfrage": { label: "Rückfrage an Unternehmen gesendet", cls: "bg-warn-soft text-warn", Icon: CornerUpLeft },
  ablehnen: { label: "Abgelehnt", cls: "bg-crit-soft text-crit", Icon: X },
};

export function DecisionPanel({
  submission,
  companyName,
  verdict,
  onDecided,
}: {
  submission: Submission;
  companyName: string;
  verdict?: AiReview["verdict"];
  onDecided: (s: Submission) => void;
}) {
  if (submission.decision) return <DecidedCard decision={submission.decision} />;
  return <DecisionForm key={submission.id} submission={submission} companyName={companyName} verdict={verdict} onDecided={onDecided} />;
}

function DecidedCard({ decision }: { decision: Decision }) {
  const m = DECIDED[decision.action];
  return (
    <section aria-labelledby="dec-h" className="rounded-xl border border-border bg-surface">
      <header className="border-b border-border px-5 py-3">
        <h2 id="dec-h" className="text-[14px] font-semibold text-foreground">Entscheidung</h2>
      </header>
      <div className="px-5 py-4">
        <span className={clsx("inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium", m.cls)}>
          <m.Icon className="h-4 w-4" aria-hidden />
          {m.label}
        </span>
        <p className="mt-3 whitespace-pre-line text-[13px] leading-relaxed text-foreground">{decision.comment}</p>
        <p className="tabular mt-3 text-[12px] text-muted">
          {decision.by} · {fmtDateTime(decision.at)}
        </p>
      </div>
    </section>
  );
}

function DecisionForm({
  submission,
  companyName,
  verdict,
  onDecided,
}: {
  submission: Submission;
  companyName: string;
  verdict?: AiReview["verdict"];
  onDecided: (s: Submission) => void;
}) {
  const suggested: Action | null = verdict ? (verdict === "plausibel" ? "genehmigen" : "rueckfrage") : null;
  const [action, setAction] = useState<Action | null>(null);
  const [comment, setComment] = useState("");
  const [aiDraft, setAiDraft] = useState<{ text: string; model: string } | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const taId = useId();
  const ta = useRef<HTMLTextAreaElement>(null);
  const reduce = useReducedMotion();

  const needsComment = action === "rueckfrage" || action === "ablehnen";
  const edited = aiDraft != null && comment !== aiDraft.text;

  async function draft() {
    setDrafting(true);
    setError(null);
    try {
      const res = await fetch(`/api/behoerde/draft/${submission.id}`, { method: "POST" });
      if (!res.ok) throw new Error();
      const d = (await res.json()) as { text: string; model: string };
      setAiDraft(d);
      setComment(d.text);
      if (!action) setAction("rueckfrage");
      requestAnimationFrame(() => {
        ta.current?.focus({ preventScroll: true });
        ta.current?.setSelectionRange(0, 0);
        if (ta.current) ta.current.scrollTop = 0;
      });
    } catch {
      setError("Der Textvorschlag konnte nicht erstellt werden. Bitte formulieren Sie die Rückfrage selbst.");
    } finally {
      setDrafting(false);
    }
  }

  async function submit() {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/behoerde/decision/${submission.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, comment }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Fehler");
      onDecided(d.submission as Submission);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Die Entscheidung konnte nicht gespeichert werden.");
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && action && (!needsComment || comment.trim())) {
        e.preventDefault();
        if (confirming) submit();
        else setConfirming(true);
      }
      if (e.key === "Escape" && confirming) setConfirming(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const canSubmit = action && (!needsComment || comment.trim().length > 0);
  const chosen = ACTIONS.find((a) => a.id === action);

  return (
    <section aria-labelledby="dec-h" className="rounded-xl border border-border bg-surface">
      <header className="flex items-center border-b border-border px-5 py-3">
        <h2 id="dec-h" className="text-[14px] font-semibold text-foreground">Entscheidung</h2>
        <span className="ml-auto text-[12px] text-muted">{OFFICER.name}</span>
      </header>
      <div className="space-y-4 px-5 py-4">
        <fieldset>
          <legend className="sr-only">Entscheidung wählen</legend>
          <div className="grid grid-cols-3 gap-2">
            {ACTIONS.map((a) => {
              const isActive = action === a.id;
              return (
                <label
                  key={a.id}
                  className={clsx(
                    "relative flex cursor-pointer flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-[13px] font-medium transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-state",
                    isActive ? a.active : "border-border text-foreground hover:border-foreground/30 hover:bg-surface-2/60",
                  )}
                >
                  <input
                    type="radio"
                    name="decision"
                    value={a.id}
                    checked={isActive}
                    onChange={() => {
                      setAction(a.id);
                      setConfirming(false);
                    }}
                    className="sr-only"
                  />
                  <a.Icon className={clsx("h-4 w-4", isActive ? "" : a.tone)} aria-hidden />
                  {a.label}
                  {suggested === a.id && (
                    <span className="absolute -top-2 rounded bg-ai px-1 text-[10px] font-semibold leading-4 text-white">KI-Empfehlung</span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <div className="flex items-end justify-between gap-2">
            <label htmlFor={taId} className="text-[12px] font-medium text-muted">
              {action === "rueckfrage" ? "Rückfrage an das Unternehmen" : action === "ablehnen" ? "Begründung der Ablehnung" : "Anmerkung (optional)"}
              {needsComment && <span className="text-crit"> *</span>}
            </label>
            {verdict && verdict !== "plausibel" && action !== "genehmigen" && (
              <button
                type="button"
                onClick={draft}
                disabled={drafting}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-ai hover:bg-ai-soft focus-visible:outline-2 focus-visible:outline-ai disabled:opacity-70"
              >
                {drafting ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <Sparkles className="h-3.5 w-3.5" aria-hidden />}
                {drafting ? "Formuliere…" : aiDraft ? "Neu vorschlagen" : "Rückfrage-Text vorschlagen"}
              </button>
            )}
          </div>
          <div className={clsx("relative mt-1.5 rounded-lg", drafting && "ai-shimmer")}>
            <textarea
              id={taId}
              ref={ta}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={aiDraft ? 12 : 4}
              placeholder={
                action === "rueckfrage"
                  ? "Welche Angaben oder Nachweise soll das Unternehmen ergänzen?"
                  : action === "ablehnen"
                    ? "Begründen Sie die Ablehnung mit Rechtsgrundlage."
                    : "z. B. Abgleich mit Firmenbuch bestätigt."
              }
              className={clsx(
                "scroll-thin block w-full resize-y rounded-lg border bg-surface px-3 py-2 text-[13px] leading-relaxed text-foreground outline-none transition placeholder:text-muted/70 focus:border-state focus:ring-2 focus:ring-state/20",
                aiDraft && !edited ? "border-ai/40" : "border-border",
                drafting && "opacity-40",
              )}
            />
          </div>
          {aiDraft && (
            <p className="mt-1.5 flex items-center gap-2 text-[11.5px] text-muted">
              <AiTag>{edited ? "KI-Entwurf, bearbeitet" : "KI-Entwurf"}</AiTag>
              {aiDraft.model} · vor dem Senden prüfen
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-crit-soft px-3 py-2 text-[12.5px] text-crit">
            {error}
          </p>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {confirming && chosen ? (
            <motion.div
              key="confirm"
              initial={reduce ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="rounded-lg border border-border bg-surface-2/60 p-3"
              role="group"
              aria-label="Entscheidung bestätigen"
            >
              <p className="text-[13px] text-foreground">
                <strong className="font-semibold">{submission.id}</strong> von {companyName} {action === "rueckfrage" ? "– Rückfrage senden?" : `${chosen.verb}?`}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">Das Unternehmen wird sofort benachrichtigt. Die Entscheidung wird mit Ihrem Namen protokolliert.</p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="rounded-md px-3 py-1.5 text-[13px] text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={submit}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-md bg-state px-3 py-1.5 text-[13px] font-medium text-white hover:bg-state/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-state disabled:opacity-70"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden />}
                  Verbindlich bestätigen
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="submit" initial={false} animate={{ opacity: 1 }} className="flex items-center justify-between gap-3">
              <span className="text-[11.5px] text-muted">
                <kbd className="rounded border border-border bg-surface-2 px-1 font-sans text-[10.5px]">Strg</kbd> +{" "}
                <kbd className="rounded border border-border bg-surface-2 px-1 font-sans text-[10.5px]">Enter</kbd>
              </span>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => setConfirming(true)}
                className="rounded-md bg-state px-4 py-2 text-[13px] font-medium text-white transition hover:bg-state/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-state disabled:cursor-not-allowed disabled:bg-border disabled:text-muted"
              >
                {chosen ? `${chosen.label} …` : "Entscheidung wählen"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
