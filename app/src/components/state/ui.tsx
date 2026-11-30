import clsx from "clsx";
import { CheckCircle2, CircleAlert, OctagonX, Sparkles } from "lucide-react";
import type { AiReview, SubmissionStatus } from "@/lib/types";
import { STATUS_LABEL } from "@/app/behoerde/_lib/view";

type Verdict = AiReview["verdict"];

export const VERDICT_META: Record<Verdict, { label: string; tone: string; soft: string; text: string; Icon: typeof CheckCircle2 }> = {
  plausibel: { label: "Plausibel", tone: "bg-ok", soft: "bg-ok-soft", text: "text-ok", Icon: CheckCircle2 },
  prüfen: { label: "Prüfen", tone: "bg-warn", soft: "bg-warn-soft", text: "text-warn", Icon: CircleAlert },
  "nicht plausibel": { label: "Nicht plausibel", tone: "bg-crit", soft: "bg-crit-soft", text: "text-crit", Icon: OctagonX },
};

export function riskTone(score: number) {
  return score >= 60 ? "crit" : score >= 21 ? "warn" : "ok";
}

export function VerdictBadge({ verdict, size = "sm" }: { verdict: Verdict; size?: "sm" | "md" }) {
  const m = VERDICT_META[verdict];
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-medium",
        m.soft,
        m.text,
        size === "sm" ? "px-1.5 py-0.5 text-[12px]" : "px-2.5 py-1 text-[13px]",
      )}
    >
      <m.Icon className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden />
      {m.label}
    </span>
  );
}

/** Kompakter Risikobalken (0–100). */
export function RiskBar({ score, className }: { score: number; className?: string }) {
  const tone = riskTone(score);
  return (
    <span className={clsx("inline-flex items-center gap-2", className)} title={`Risikowert ${score} von 100`}>
      <span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        <span
          className={clsx("absolute inset-y-0 left-0 rounded-full", tone === "crit" ? "bg-crit" : tone === "warn" ? "bg-warn" : "bg-ok")}
          style={{ width: `${Math.max(4, score)}%` }}
        />
      </span>
      <span className="tabular w-6 text-right text-[12px] text-muted">
        <span className="sr-only">Risiko </span>
        {score}
      </span>
    </span>
  );
}

/** Segmentierte Risikoanzeige für die Fallansicht. */
export function RiskGauge({ score }: { score: number }) {
  const segments = 20;
  const filled = Math.round((score / 100) * segments);
  const tone = riskTone(score);
  const label = tone === "crit" ? "hoch" : tone === "warn" ? "mittel" : "gering";
  return (
    <div role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label="Risikowert">
      <div className="flex items-baseline justify-between">
        <span className="text-[12px] font-medium text-muted">Risikowert</span>
        <span className="tabular text-[13px] text-muted">
          <span className={clsx("text-[22px] font-semibold tracking-tight", tone === "crit" ? "text-crit" : tone === "warn" ? "text-warn" : "text-ok")}>
            {score}
          </span>
          <span className="ml-0.5">/100 · {label}</span>
        </span>
      </div>
      <div className="mt-1.5 flex gap-[3px]" aria-hidden>
        {Array.from({ length: segments }, (_, i) => {
          const segTone = i < 4 ? "ok" : i < 12 ? "warn" : "crit";
          return (
            <span
              key={i}
              className={clsx(
                "h-2 flex-1 rounded-[2px] transition-colors",
                i < filled ? (segTone === "crit" ? "bg-crit" : segTone === "warn" ? "bg-warn" : "bg-ok") : "bg-surface-2",
              )}
            />
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted" aria-hidden>
        <span>0</span>
        <span>20</span>
        <span>60</span>
        <span>100</span>
      </div>
    </div>
  );
}

const STATUS_STYLE: Record<SubmissionStatus, string> = {
  eingereicht: "bg-state-soft text-state",
  in_pruefung: "bg-state-soft text-state",
  rueckfrage: "bg-warn-soft text-warn",
  genehmigt: "bg-ok-soft text-ok",
  abgelehnt: "bg-crit-soft text-crit",
};

export function StatusPill({ status }: { status: SubmissionStatus }) {
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium", STATUS_STYLE[status])}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

/** Kennzeichnung KI-generierter Inhalte (Transparenz nach KI-Verordnung). */
export function AiTag({ children = "KI-Empfehlung", className }: { children?: React.ReactNode; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-md bg-ai-soft px-1.5 py-0.5 text-[11px] font-medium text-ai", className)}>
      <Sparkles className="h-3 w-3" aria-hidden />
      {children}
    </span>
  );
}

/** Herkunft eines gemeldeten Werts (wie vom Unternehmen übermittelt). */
export function SourceTag({ source, confidence }: { source?: string; confidence?: number }) {
  if (!source) return null;
  const isUser = source === "Eingabe";
  const isAi = /KI/i.test(source);
  return (
    <span
      className={clsx(
        "inline-flex max-w-full items-center gap-1 truncate rounded px-1.5 py-px text-[11px] leading-4",
        isAi ? "bg-ai-soft text-ai" : isUser ? "bg-surface-2 text-muted" : "bg-state-soft text-state",
      )}
      title={confidence != null ? `Quelle: ${source} · Konfidenz ${Math.round(confidence * 100)} %` : `Quelle: ${source}`}
    >
      <span className="truncate">{isUser ? "Eingabe Unternehmen" : source}</span>
      {confidence != null && confidence < 0.9 && <span className="tabular opacity-70">{Math.round(confidence * 100)} %</span>}
    </span>
  );
}
