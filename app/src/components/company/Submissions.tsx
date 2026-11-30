"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, CircleCheck, Clock3, FileText, Inbox, Landmark, Loader2, MessageSquareReply, Scale, ShieldCheck, X, XCircle } from "lucide-react";
import clsx from "clsx";
import type { FieldValue, Submission, SubmissionStatus } from "@/lib/types";
import { getDuty } from "@/data/duties";
import type { FormState } from "@/lib/agent/types";
import { rowName } from "@/lib/agent/form";
import { fmtDate, fmtDateTime, fmtPct, todayISO } from "@/lib/agent/format";

const fv = (form: FormState, k: string) => (form.data[k] as FieldValue | undefined)?.value;
const rows = (form: FormState, k: string) => (form.data[k] as Record<string, FieldValue>[] | undefined) ?? [];

/* ------------------------------------------------------------------ Confirm modal */

export function ConfirmModal({
  form,
  open,
  onClose,
  onSubmitted,
  actor,
}: {
  form: FormState;
  open: boolean;
  onClose: () => void;
  onSubmitted: (s: Submission) => void;
  actor: string;
}) {
  const [c1, setC1] = useState(false);
  const [c2, setC2] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const wiereg = form.formId === "wiereg-meldung";

  const close = () => {
    setC1(false);
    setC2(false);
    setError(null);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => dialogRef.current?.querySelector<HTMLElement>("input,button")?.focus(), 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !sending) close();
      if (e.key === "Tab" && dialogRef.current) {
        const els = Array.from(dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]),input,a[href]"));
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async () => {
    setSending(true);
    setError(null);
    const by = { source: "Ihre Eingabe", confidence: 1 };
    const data = wiereg
      ? { ...form.data, erkl_sorgfalt: { value: true, ...by }, erkl_richtig: { value: true, ...by }, erkl_datum: { value: todayISO(), ...by } }
      : { ...form.data, erkl_groesse: { value: true, ...by }, erkl_einreicher: { value: true, ...by }, erkl_datum: { value: todayISO(), ...by } };
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId: form.companyId, dutyId: form.dutyId, formId: form.formId, data, actor }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setC1(false);
      setC2(false);
      onSubmitted(json as Submission);
    } catch (e) {
      setError(`Übermittlung fehlgeschlagen: ${(e as Error).message}. Bitte erneut versuchen.`);
    } finally {
      setSending(false);
    }
  };

  const owners = rows(form, "eigentuemer");
  const recipient = wiereg ? "BMF – Register der wirtschaftlichen Eigentümer" : form.authority;
  const labels = wiereg
    ? [
        "Die Identität der wirtschaftlichen Eigentümer wurde mit angemessener Sorgfalt festgestellt und überprüft (§ 3 WiEReG).",
        "Ich bestätige die Richtigkeit und Vollständigkeit der Angaben.",
      ]
    : ["Die Angaben zur Größenklasse sind richtig.", "Ich bin zur Einreichung berechtigt und bestätige die Richtigkeit der Angaben."];

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-foreground/35 backdrop-blur-[2px]" onClick={() => !sending && close()} aria-hidden />
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            initial={reduce ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-[560px] overflow-hidden rounded-2xl bg-surface shadow-[0_24px_64px_-16px_rgba(28,27,25,0.35)]"
          >
            <header className="flex items-start justify-between gap-4 px-6 pt-5 pb-4">
              <div>
                <h2 id="confirm-title" className="text-[18px] font-semibold tracking-tight">
                  Meldung verbindlich einreichen
                </h2>
                <p className="mt-1 text-[13px] text-muted">Bitte prüfen Sie, was übermittelt wird.</p>
              </div>
              <button
                type="button"
                onClick={close}
                disabled={sending}
                aria-label="Schließen"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="scroll-thin max-h-[60dvh] overflow-y-auto px-6">
              <dl className="divide-y divide-border rounded-xl border border-border text-[13px]">
                <div className="flex items-start gap-3 px-4 py-3">
                  <Landmark className="mt-0.5 h-4 w-4 shrink-0 text-state" aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-[11.5px] text-muted">Empfänger</dt>
                    <dd className="font-medium">{recipient}</dd>
                    <dd className="text-[12px] text-muted">Übermittlung über das Unternehmensserviceportal (USP)</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3 px-4 py-3">
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <dt className="text-[11.5px] text-muted">Meldung</dt>
                    <dd className="font-medium">
                      {wiereg ? `${fv(form, "meldungsart") ?? "Meldung"} · ${fv(form, "rt_name")}` : `${form.title}`}
                    </dd>
                    {wiereg && fv(form, "aenderung_stichtag") && (
                      <dd className="text-[12px] text-muted tabular">Änderung wirksam seit {fmtDate(String(fv(form, "aenderung_stichtag")))}</dd>
                    )}
                    {wiereg && owners.length > 0 && (
                      <dd className="mt-2">
                        <ul className="space-y-1">
                          {owners.map((o, i) => (
                            <li key={i} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                              <span>
                                {rowName(o)} <span className="text-muted">· {String(o.art?.value ?? "")}</span>
                              </span>
                              <span className="tabular font-medium">{typeof o.anteil?.value === "number" ? fmtPct(o.anteil.value) : "–"}</span>
                            </li>
                          ))}
                        </ul>
                      </dd>
                    )}
                  </div>
                </div>
                {wiereg && (
                  <div className="flex items-start gap-3 px-4 py-3">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden />
                    <div>
                      <dt className="text-[11.5px] text-muted">Meldepflichtiger</dt>
                      <dd className="font-medium">
                        {String(fv(form, "melder_name") ?? actor)}, {String(fv(form, "melder_funktion") ?? "")}
                      </dd>
                      <dd className="text-[12px] text-muted">{String(fv(form, "melder_email") ?? "")}</dd>
                    </div>
                  </div>
                )}
              </dl>

              <fieldset className="mt-4 space-y-2.5">
                <legend className="sr-only">Erklärung</legend>
                {labels.map((l, i) => {
                  const checked = i === 0 ? c1 : c2;
                  return (
                    <label key={l} className="flex cursor-pointer items-start gap-3 rounded-lg px-1 py-1 text-[13px] leading-snug">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => (i === 0 ? setC1 : setC2)(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand)]"
                      />
                      <span>{l}</span>
                    </label>
                  );
                })}
              </fieldset>

              <p className="mt-4 mb-5 flex gap-2.5 rounded-lg bg-surface-2 px-3.5 py-3 text-[12px] leading-relaxed text-muted">
                <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  Sie bestätigen die Richtigkeit und Vollständigkeit der Angaben. Der Agent hat die Meldung vorbereitet, verantwortlich bleibt der Meldepflichtige.
                  {wiereg && (
                    <>
                      {" "}
                      Unrichtige oder unvollständige Meldungen sind nach{" "}
                      <a
                        className="font-medium text-state underline underline-offset-2"
                        href="https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009980&Paragraf=15"
                        target="_blank"
                        rel="noreferrer"
                      >
                        § 15 WiEReG
                      </a>{" "}
                      mit bis zu 200.000 € strafbar.
                    </>
                  )}
                </span>
              </p>
              {error && (
                <p role="alert" className="mb-4 rounded-lg bg-crit-soft px-3 py-2 text-[12.5px] text-crit">
                  {error}
                </p>
              )}
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-border bg-background/60 px-6 py-4">
              <span className="min-w-0 text-[12px] leading-snug text-muted">
                Unterzeichnet als <span className="font-medium text-foreground">{actor}</span> · ID Austria
              </span>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={close}
                  disabled={sending}
                  className="h-10 rounded-lg px-4 text-[13.5px] font-medium text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
                >
                  Abbrechen
                </button>
                <button
                  type="button"
                  onClick={submit}
                  disabled={!c1 || !c2 || sending}
                  className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-brand px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted"
                >
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                  {sending ? "Wird übermittelt …" : "Verbindlich einreichen"}
                </button>
              </div>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ Status */

const STATUS_META: Record<SubmissionStatus, { label: string; cls: string }> = {
  eingereicht: { label: "Eingereicht", cls: "bg-state-soft text-state" },
  in_pruefung: { label: "In Prüfung", cls: "bg-state-soft text-state" },
  rueckfrage: { label: "Rückfrage", cls: "bg-warn-soft text-warn" },
  genehmigt: { label: "Genehmigt", cls: "bg-ok-soft text-ok" },
  abgelehnt: { label: "Abgelehnt", cls: "bg-crit-soft text-crit" },
};

export function SubmissionStatusChip({ status }: { status: SubmissionStatus }) {
  const m = STATUS_META[status];
  const live = status === "eingereicht" || status === "in_pruefung";
  return (
    <span className={clsx("inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[11.5px] font-medium", m.cls)}>
      {live && (
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-50 motion-reduce:animate-none" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {m.label}
    </span>
  );
}

export function StatusTimeline({ s }: { s: Submission }) {
  const at = (st: SubmissionStatus) => [...s.history].reverse().find((h) => h.status === st);
  const decided = s.status === "genehmigt" || s.status === "rueckfrage" || s.status === "abgelehnt";
  const final = decided ? STATUS_META[s.status].label : "Entscheidung";
  const steps: { key: string; label: string; done: boolean; current: boolean; time?: string; note?: string; tone?: string }[] = [
    { key: "e", label: "Eingereicht", done: true, current: s.status === "eingereicht", time: at("eingereicht")?.at, note: "über USP an die Behörde übermittelt" },
    {
      key: "p",
      label: "In Prüfung",
      done: s.status !== "eingereicht",
      current: s.status === "in_pruefung",
      time: at("in_pruefung")?.at,
      note: s.status === "eingereicht" ? "wartet auf Vorprüfung" : "KI-Vorprüfung und Sachbearbeitung",
    },
    {
      key: "d",
      label: final,
      done: decided,
      current: false,
      time: decided ? (s.decision?.at ?? at(s.status)?.at) : undefined,
      note: decided ? (s.decision?.by ? `durch ${s.decision.by}` : undefined) : "durch Sachbearbeiter:in",
      tone: s.status === "genehmigt" ? "ok" : s.status === "rueckfrage" ? "warn" : s.status === "abgelehnt" ? "crit" : undefined,
    },
  ];
  return (
    <ol className="relative" aria-label="Bearbeitungsstatus">
      {steps.map((st, i) => (
        <li key={st.key} className="relative flex gap-3 pb-4 last:pb-0">
          {i < steps.length - 1 && (
            <span className={clsx("absolute top-5 bottom-0 left-[9px] w-px", st.done && steps[i + 1].done ? "bg-foreground/30" : "bg-border")} aria-hidden />
          )}
          <span
            className={clsx(
              "relative z-[1] mt-0.5 grid h-[19px] w-[19px] shrink-0 place-items-center rounded-full border",
              st.done
                ? st.tone === "ok"
                  ? "border-ok bg-ok text-white"
                  : st.tone === "warn"
                    ? "border-warn bg-warn text-white"
                    : st.tone === "crit"
                      ? "border-crit bg-crit text-white"
                      : "border-foreground bg-foreground text-white"
                : st.current
                  ? "border-state bg-surface"
                  : "border-border bg-surface",
            )}
          >
            {st.done ? (
              st.tone === "warn" ? (
                <MessageSquareReply className="h-2.5 w-2.5" />
              ) : st.tone === "crit" ? (
                <XCircle className="h-2.5 w-2.5" />
              ) : (
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              )
            ) : st.current || (i === 1 && s.status === "eingereicht") ? (
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-state motion-reduce:animate-none" />
            ) : null}
          </span>
          <div className="min-w-0 flex-1">
            <p className={clsx("text-[13px] leading-5", st.done || st.current ? "font-medium" : "text-muted")}>{st.label}</p>
            <p className="text-[11.5px] text-muted tabular">
              {st.time ? fmtDateTime(st.time) : ""}
              {st.time && st.note ? " · " : ""}
              {st.note}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function DecisionNote({ s, onReply }: { s: Submission; onReply?: (s: Submission) => void }) {
  if (!s.decision?.comment) return null;
  const warn = s.status === "rueckfrage";
  const crit = s.status === "abgelehnt";
  return (
    <div className={clsx("mt-3 rounded-lg px-3.5 py-3", warn ? "bg-warn-soft" : crit ? "bg-crit-soft" : "bg-ok-soft")} role={warn ? "alert" : undefined}>
      <p className={clsx("text-[12px] font-semibold", warn ? "text-warn" : crit ? "text-crit" : "text-ok")}>
        {warn ? "Rückfrage der Behörde" : crit ? "Begründung der Ablehnung" : "Anmerkung der Behörde"}
      </p>
      <p className="mt-1 text-[13px] leading-relaxed text-foreground">„{s.decision.comment}“</p>
      <p className="mt-1.5 text-[11.5px] text-muted">
        {s.decision.by} · {fmtDateTime(s.decision.at)}
      </p>
      {warn && onReply && (
        <button
          type="button"
          onClick={() => onReply(s)}
          className="mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-[12.5px] font-medium text-white hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <MessageSquareReply className="h-3.5 w-3.5" aria-hidden /> Mit Agent beantworten
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Receipt (after submit) */

export function Receipt({ s, onShowAll, onNew, onReply }: { s: Submission; onShowAll: () => void; onNew: () => void; onReply: (s: Submission) => void }) {
  const reduce = useReducedMotion();
  const duty = getDuty(s.dutyId);
  return (
    <div className="px-5 py-6">
      <motion.div
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 22 }}
        className="grid h-11 w-11 place-items-center rounded-full bg-ok text-white"
      >
        <CircleCheck className="h-6 w-6" aria-hidden />
      </motion.div>
      <h2 className="mt-4 text-[20px] font-semibold tracking-tight">Erfolgreich eingereicht</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-muted">
        {duty?.authority ?? "Die Behörde"} hat Ihre Meldung erhalten. Den Bearbeitungsstand sehen Sie hier live.
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border text-[12px]">
        <div className="bg-surface px-3.5 py-3">
          <dt className="text-muted">Einreichungsnummer</dt>
          <dd className="mt-0.5 font-mono text-[15px] font-semibold tracking-tight">{s.id}</dd>
        </div>
        <div className="bg-surface px-3.5 py-3">
          <dt className="text-muted">Eingereicht am</dt>
          <dd className="mt-0.5 text-[14px] font-medium tabular">{fmtDateTime(s.submittedAt)}</dd>
        </div>
      </dl>
      <div className="mt-5 rounded-xl border border-border px-4 py-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[12.5px] font-semibold">Bearbeitungsstand</h3>
          <SubmissionStatusChip status={s.status} />
        </div>
        <StatusTimeline s={s} />
        <DecisionNote s={s} onReply={onReply} />
      </div>
      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={onShowAll}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-[13px] font-medium hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-state"
        >
          <Inbox className="h-3.5 w-3.5" aria-hidden /> Alle Einreichungen
        </button>
        <button type="button" onClick={onNew} className="h-9 rounded-lg px-3 text-[13px] text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state">
          Schließen
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ List */

export function SubmissionsList({ items, loaded, onReply }: { items: Submission[]; loaded: boolean; onReply: (s: Submission) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...items].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const firstOpen = open ?? sorted.find((s) => s.status === "rueckfrage")?.id ?? sorted[0]?.id ?? null;
  if (!loaded)
    return (
      <div className="space-y-3 p-5" aria-label="Einreichungen werden geladen">
        {[0, 1].map((i) => (
          <div key={i} className="rounded-xl border border-border p-4">
            <div className="ai-shimmer h-3 w-1/2 rounded" />
            <div className="ai-shimmer mt-2 h-3 w-1/3 rounded" />
          </div>
        ))}
      </div>
    );
  if (!sorted.length)
    return (
      <div className="flex h-full flex-col items-center justify-center px-8 py-12 text-center">
        <Inbox className="h-6 w-6 text-muted" aria-hidden />
        <p className="mt-3 text-[14px] font-medium">Noch keine Einreichungen</p>
        <p className="mt-1 max-w-[280px] text-[12.5px] leading-relaxed text-muted">Eingereichte Meldungen und Rückfragen der Behörden erscheinen hier – mit Live-Status.</p>
      </div>
    );
  return (
    <ul className="space-y-3 p-5">
      {sorted.map((s) => {
        const duty = getDuty(s.dutyId);
        const expanded = firstOpen === s.id;
        return (
          <li key={s.id} className={clsx("rounded-xl border bg-surface", s.status === "rueckfrage" ? "border-warn/40" : "border-border")}>
            <button
              type="button"
              onClick={() => setOpen(expanded ? "" : s.id)}
              aria-expanded={expanded}
              className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-state"
            >
              <span className="min-w-0">
                <span className="block truncate text-[13.5px] font-medium">{duty?.shortTitle ?? s.formId}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-muted tabular">
                  <span className="font-mono">{s.id}</span> · <Clock3 className="h-3 w-3" aria-hidden /> {fmtDateTime(s.submittedAt)}
                </span>
              </span>
              <SubmissionStatusChip status={s.status} />
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="border-t border-border px-4 pt-3.5 pb-4">
                    <StatusTimeline s={s} />
                    <DecisionNote s={s} onReply={onReply} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
