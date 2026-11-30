"use client";

import { useState } from "react";
import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown, CircleAlert, Database, Info, OctagonX, ShieldCheck, Sparkles } from "lucide-react";
import type { AiReview, Finding } from "@/lib/types";
import { fmtDateTime } from "./format";
import { AiTag, RiskGauge, VERDICT_META } from "./ui";

type Review = AiReview & { mode?: "llm" | "regelwerk"; durationMs?: number };

const GROUPS: { sev: Finding["severity"]; label: string; Icon: typeof Info; cls: string; soft: string }[] = [
  { sev: "kritisch", label: "Kritisch", Icon: OctagonX, cls: "text-crit", soft: "bg-crit-soft" },
  { sev: "warnung", label: "Zu prüfen", Icon: CircleAlert, cls: "text-warn", soft: "bg-warn-soft" },
  { sev: "info", label: "Hinweise", Icon: Info, cls: "text-state", soft: "bg-state-soft" },
];

const CHECK_STEPS = ["Firmenbuch und Urkundensammlung", "WiEReG-Register", "Zentrales Melderegister (ZMR)", "Sanktions- und PEP-Listen", "Vollständigkeit und Rechtsgrundlagen"];

const FIELD_WORDS: Record<string, string> = {
  eigentuemer: "Eigentümer", geburtsort: "Geburtsort", geburtsdatum: "Geburtsdatum", vorname: "Vorname", nachname: "Nachname",
  staatsangehoerigkeit: "Staatsangehörigkeit", wohnsitzland: "Wohnsitzland", wohnsitz: "Wohnsitz", anteil: "Anteil",
  ausweis: "Ausweis", ausweisnummer: "Ausweisnummer", art: "Art", stichtag: "Stichtag", meldungsart: "Meldungsart",
  rechtstraeger: "Rechtsträger", melder: "Melder", email: "E-Mail", treuhand: "Treuhand", kontrolle: "Kontrolle",
};

/** Turns raw form paths like `eigentuemer[0].geburtsort` into "Eigentümer 1 › Geburtsort". */
function humanizePaths(text: string): string {
  return text.replace(/\b([a-z][a-zA-Z]*)(\[\d+\])?((?:\.[a-zA-Z]+(?:\[\d+\])?)+)\b/g, (m) => {
    const first = m.split(/[.[]/)[0].toLowerCase();
    if (!m.includes(".") || !(first in FIELD_WORDS)) return m;
    return m
      .split(".")
      .map((seg) => {
        const [, key, idx] = seg.match(/^([a-zA-Z]+)(?:\[(\d+)\])?$/) ?? [];
        if (!key) return seg;
        const word = FIELD_WORDS[key.toLowerCase()] ?? key.charAt(0).toUpperCase() + key.slice(1);
        return idx !== undefined ? `${word} ${Number(idx) + 1}` : word;
      })
      .join(" › ");
  });
}

export function AiReviewPanel({ review, running, onJump }: { review?: Review; running: boolean; onJump: (field?: string) => void }) {
  return (
    <section aria-labelledby="ki-h" className="overflow-hidden rounded-xl border border-ai/25 bg-surface">
      <header className="flex items-center gap-2 border-b border-ai/15 bg-ai-soft/50 px-5 py-3">
        <Sparkles className="h-4 w-4 text-ai" aria-hidden />
        <h2 id="ki-h" className="text-[14px] font-semibold text-foreground">
          KI-Vorprüfung
        </h2>
        <AiTag className="ml-auto" />
      </header>
      {review ? <ReviewBody review={review} onJump={onJump} /> : running ? <Running /> : <p className="px-5 py-6 text-[13px] text-muted">Für diese Einreichung liegt keine KI-Vorprüfung vor.</p>}
    </section>
  );
}

function Running() {
  const reduce = useReducedMotion();
  return (
    <div className="px-5 py-5" role="status" aria-live="polite">
      <p className="text-[13px] font-medium text-ai">KI prüft die Einreichung gegen staatliche Register …</p>
      <ul className="mt-4 space-y-2.5">
        {CHECK_STEPS.map((s, i) => (
          <motion.li
            key={s}
            initial={reduce ? false : { opacity: 0.35 }}
            animate={{ opacity: 1 }}
            transition={{ delay: i * 0.9, duration: 0.4 }}
            className="flex items-center gap-2.5 text-[13px] text-foreground"
          >
            <Database className="h-3.5 w-3.5 text-ai" aria-hidden />
            {s}
          </motion.li>
        ))}
      </ul>
      <div className="mt-5 space-y-2" aria-hidden>
        <div className="ai-shimmer h-3 w-full rounded" />
        <div className="ai-shimmer h-3 w-11/12 rounded" />
        <div className="ai-shimmer h-3 w-3/4 rounded" />
      </div>
    </div>
  );
}

function ReviewBody({ review, onJump }: { review: Review; onJump: (field?: string) => void }) {
  const meta = VERDICT_META[review.verdict];
  const [showInfo, setShowInfo] = useState(review.findings.every((f) => f.severity === "info"));
  return (
    <div>
      <div className="space-y-4 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className={clsx("flex h-10 w-10 items-center justify-center rounded-lg", meta.soft, meta.text)} aria-hidden>
            <meta.Icon className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[12px] text-muted">Empfehlung</p>
            <p className={clsx("text-[18px] font-semibold leading-tight tracking-tight", meta.text)}>{meta.label}</p>
          </div>
        </div>
        <RiskGauge score={review.riskScore} />
        <p className="text-[13.5px] leading-relaxed text-foreground">{review.summary}</p>
      </div>

      <div className="border-t border-border px-5 py-4">
        <h3 className="text-[12px] font-medium text-muted">Befunde</h3>
        <div className="mt-2 space-y-4">
          {GROUPS.map((g) => {
            const list = review.findings.filter((f) => f.severity === g.sev);
            if (!list.length) return null;
            const collapsible = g.sev === "info" && review.findings.some((f) => f.severity !== "info");
            const open = !collapsible || showInfo;
            return (
              <div key={g.sev}>
                <button
                  type="button"
                  disabled={!collapsible}
                  onClick={() => setShowInfo((v) => !v)}
                  aria-expanded={collapsible ? open : undefined}
                  className={clsx("flex w-full items-center gap-1.5 text-[12px] font-semibold", g.cls, collapsible && "hover:underline")}
                >
                  <g.Icon className="h-3.5 w-3.5" aria-hidden />
                  {g.label}
                  <span className="tabular font-normal text-muted">({list.length})</span>
                  {collapsible && <ChevronDown className={clsx("ml-auto h-3.5 w-3.5 text-muted transition-transform", open && "rotate-180")} aria-hidden />}
                </button>
                {open && (
                  <ul className="mt-2 space-y-2">
                    {list.map((f, i) => (
                      <li key={i}>
                        <button
                          type="button"
                          onClick={() => onJump(f.field)}
                          className="group w-full rounded-lg border border-border px-3 py-2.5 text-left transition-colors hover:border-ai/40 hover:bg-ai-soft/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ai"
                        >
                          <span className="block text-[13px] leading-snug text-foreground">{humanizePaths(f.message)}</span>
                          {f.evidence && (
                            <span className="mt-1.5 flex gap-1.5 text-[11.5px] leading-snug text-muted">
                              <Database className="mt-px h-3 w-3 shrink-0" aria-hidden />
                              <span>
                                <span className="sr-only">Beleg: </span>
                                {humanizePaths(f.evidence)}
                              </span>
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border px-5 py-4">
        <h3 className="text-[12px] font-medium text-muted">Abgeglichen mit</h3>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {review.checkedAgainst.map((c) => (
            <li key={c} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-0.5 text-[12px] text-foreground">
              <Check className="h-3 w-3 text-ok" aria-hidden />
              {c}
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
          <dt className="text-muted">Modell</dt>
          <dd className="text-foreground">{review.model}</dd>
          <dt className="text-muted">Erstellt</dt>
          <dd className="tabular text-foreground">
            {fmtDateTime(review.at)}
            {review.durationMs ? ` · ${new Intl.NumberFormat("de-AT", { maximumFractionDigits: 0 }).format(review.durationMs / 1000)} s` : ""}
          </dd>
        </dl>
      </div>

      <p className="flex gap-2 border-t border-ai/15 bg-ai-soft/40 px-5 py-3 text-[12px] leading-snug text-foreground">
        <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-ai" aria-hidden />
        <span>
          <strong className="font-semibold">KI-Empfehlung – die Entscheidung trifft die Sachbearbeitung.</strong> Befunde sind mit Registerquellen belegt und vor
          der Entscheidung zu prüfen (menschliche Aufsicht nach KI-Verordnung).
        </span>
      </p>
    </div>
  );
}
