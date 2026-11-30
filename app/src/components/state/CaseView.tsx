"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowLeft, Bot, Building2, CircleUserRound, Landmark } from "lucide-react";
import type { FormSchema, Submission } from "@/lib/types";
import type { Comparison } from "@/lib/review";
import type { QueueItem } from "@/app/behoerde/_lib/view";
import { isOpen } from "@/app/behoerde/_lib/view";
import { getDuty } from "@/data/duties";
import { fmtDateTime } from "./format";
import { AiReviewPanel } from "./AiReviewPanel";
import { ComparisonPanel, SectionCard, SubmittedData, fieldDomId, flagsFromFindings } from "./CaseData";
import { DecisionPanel } from "./DecisionPanel";
import { REFRESH_EVENT } from "./SubNav";
import { StatusPill, VerdictBadge } from "./ui";

type Payload = { submission: Submission; item: QueueItem; form: FormSchema | null; comparison: Comparison; reviewRunning: boolean };

export function CaseView({ id }: { id: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/behoerde/submissions/${id}`, { cache: "no-store" });
    if (res.status === 404) return setMissing(true);
    if (res.ok) {
      setMissing(false);
      setData((await res.json()) as Payload);
    }
  }, [id]);

  const running = data?.reviewRunning ?? true;
  useEffect(() => {
    const first = setTimeout(load, 0);
    const poll = setInterval(() => document.visibilityState === "visible" && load(), running ? 2500 : 8000);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load, running]);

  const flags = useMemo(() => flagsFromFindings(data?.submission.review?.findings), [data?.submission.review]);

  const jump = useCallback((field?: string) => {
    if (!field) return;
    const parts = field.split(".");
    for (let i = parts.length; i > 0; i--) {
      const el = document.getElementById(fieldDomId(parts.slice(0, i).join(".")));
      if (!el) continue;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      el.animate(
        [
          { boxShadow: "0 0 0 0 rgba(109,74,217,0)", backgroundColor: "rgba(240,235,253,0)" },
          { boxShadow: "0 0 0 4px rgba(109,74,217,0.35)", backgroundColor: "rgba(240,235,253,1)", offset: 0.2 },
          { boxShadow: "0 0 0 0 rgba(109,74,217,0)", backgroundColor: "rgba(240,235,253,0)" },
        ],
        { duration: reduce ? 1 : 1600, easing: "ease-out" },
      );
      return;
    }
  }, []);

  if (missing) {
    return (
      <div className="mx-auto max-w-[1680px] px-6 py-16 text-center">
        <p className="text-[15px] font-medium">Einreichung {id} nicht gefunden</p>
        <p className="mt-1 text-[13px] text-muted">Möglicherweise wurde die Demo zurückgesetzt.</p>
        <Link href="/behoerde" className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-state hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Zum Eingangskorb
        </Link>
      </div>
    );
  }
  if (!data) return <CaseSkeleton />;

  const { submission: sub, item, form, comparison } = data;
  const duty = getDuty(sub.dutyId);

  return (
    <div className="mx-auto max-w-[1680px] px-6 pb-20 pt-6">
      <nav aria-label="Brotkrumen" className="flex items-center gap-1.5 text-[13px] text-muted">
        <Link href="/behoerde" className="inline-flex items-center gap-1 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Eingangskorb
        </Link>
        <span aria-hidden>/</span>
        <span className="font-mono text-[12.5px] text-foreground">{sub.id}</span>
      </nav>

      <header className="mt-3 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <h1 className="text-[26px] font-semibold tracking-tight text-foreground">{item.companyName}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-muted">
            <span className="text-foreground">{duty?.title ?? item.dutyTitle}</span>
            {item.meldungsart && <><span aria-hidden>·</span><span>{item.meldungsart}</span></>}
            <span aria-hidden>·</span>
            <span className="tabular">{item.fn}</span>
            <span aria-hidden>·</span>
            <span>eingegangen {fmtDateTime(sub.submittedAt)}</span>
          </p>
          {duty && (
            <p className="mt-1 text-[12px] text-muted">
              Rechtsgrundlage{" "}
              {duty.risUrl ? (
                <a href={duty.risUrl} target="_blank" rel="noreferrer" className="text-state underline-offset-2 hover:underline">
                  {duty.legalBasis}
                </a>
              ) : (
                duty.legalBasis
              )}{" "}
              · Frist: {duty.deadline.split(";")[0]}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {sub.review && <VerdictBadge verdict={sub.review.verdict} size="md" />}
          <StatusPill status={sub.status} />
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="min-w-0 space-y-4">
          {comparison.rows.length > 0 && <ComparisonPanel comparison={comparison} onJump={jump} />}
          <SubmittedData form={form} data={sub.data} flags={flags} />
          <Timeline history={sub.history} />
        </div>
        <aside className="space-y-4 lg:sticky lg:top-[7.5rem] lg:max-h-[calc(100vh-8.5rem)] lg:self-start lg:overflow-y-auto lg:pb-2 scroll-thin" aria-label="KI-Vorprüfung und Entscheidung">
          <AiReviewPanel review={sub.review} running={data.reviewRunning} onJump={jump} />
          {(sub.review || !isOpen(sub.status)) && (
            <DecisionPanel
              submission={sub}
              companyName={item.companyName}
              verdict={sub.review?.verdict}
              onDecided={() => load()}
            />
          )}
        </aside>
      </div>
    </div>
  );
}

function actorIcon(actor: string) {
  if (/KI/.test(actor)) return { Icon: Bot, cls: "bg-ai-soft text-ai" };
  if (/Mag\.|Sachbearbeit|BMF|Firmenbuchgericht|Finanzamt/.test(actor)) return { Icon: Landmark, cls: "bg-state-soft text-state" };
  if (/GmbH|AG|FlexCo/.test(actor)) return { Icon: Building2, cls: "bg-surface-2 text-muted" };
  return { Icon: CircleUserRound, cls: "bg-surface-2 text-muted" };
}

function Timeline({ history }: { history: Submission["history"] }) {
  const entries = [...history].reverse();
  return (
    <SectionCard id="verlauf" title="Verlauf" aside={<span className="text-[12px] text-muted">revisionssicher protokolliert</span>}>
      <ol className="relative">
        {entries.map((h, i) => {
          const { Icon, cls } = actorIcon(h.actor);
          return (
            <li key={`${h.at}-${i}`} className="relative flex gap-3 pb-4 last:pb-0">
              {i < entries.length - 1 && <span className="absolute bottom-0 left-[13px] top-7 w-px bg-border" aria-hidden />}
              <span className={clsx("relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full", cls)} aria-hidden>
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="line-clamp-3 whitespace-pre-line text-[13px] leading-snug text-foreground">{h.note}</p>
                <p className="tabular mt-0.5 text-[12px] text-muted">
                  {h.actor} · {fmtDateTime(h.at)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </SectionCard>
  );
}

export function CaseSkeleton() {
  return (
    <div className="mx-auto max-w-[1680px] px-6 pb-20 pt-6" aria-busy="true" aria-label="Fall wird geladen">
      <div className="h-4 w-48 animate-pulse rounded bg-surface-2" />
      <div className="mt-4 h-8 w-80 animate-pulse rounded bg-surface-2" />
      <div className="mt-2 h-4 w-[520px] max-w-full animate-pulse rounded bg-surface-2" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="space-y-4">
          {[220, 280, 360].map((h) => (
            <div key={h} className="animate-pulse rounded-xl border border-border bg-surface" style={{ height: h }} />
          ))}
        </div>
        <div className="h-[520px] animate-pulse rounded-xl border border-border bg-surface" />
      </div>
    </div>
  );
}
