"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { Loader2, RefreshCw, Scale, Sparkles } from "lucide-react";
import type { QueueItem } from "@/app/behoerde/_lib/view";
import { isOpen } from "@/app/behoerde/_lib/view";
import {
  duplicateFields,
  dutyBurdens,
  FILINGS_PER_YEAR,
  HOURLY_RATE_EUR,
  REVIEW_MINUTES_AI,
  REVIEW_MINUTES_MANUAL,
  SAVING_PER_REVIEW_EUR,
  STATE_HOURLY_RATE_EUR,
  type ProposalSet,
} from "@/app/behoerde/_lib/dereg";
import { DUTIES } from "@/data/duties";
import { fmtDateTime, fmtEur, fmtNum, fmtPct } from "./format";
import { REFRESH_EVENT } from "./SubNav";
import { AiTag, VERDICT_META } from "./ui";

const FACTS = [
  { value: "≈ 20 Mrd. €", label: "Bürokratiekosten der Unternehmen pro Jahr", src: 1 },
  { value: "≈ 15.000", label: "Informationspflichten im Bundesrecht", src: 2 },
  { value: "44 %", label: "der Bundesbediensteten gehen in den nächsten 13 Jahren in Pension", src: 3 },
];

const SOURCES = [
  "EcoAustria (2026): Bürokratiekosten für Unternehmen in Österreich – Kosten der Unternehmen.",
  "Bundeskanzleramt: Bestandsaufnahme der Informationsverpflichtungen im Bundesrecht.",
  "Bundeskanzleramt: Das Personal des Bundes – Altersstruktur und Pensionierungen.",
  `Modellrechnung: Aufwand je Meldung (KMU, ohne Steuerberatung) × ${fmtNum(HOURLY_RATE_EUR)} €/h Vollkosten × angenommene Einreichungen pro Jahr. Mengengerüst gerundet, Demo-Annahme.`,
  `Behördenseite: manuelle Erstprüfung ${REVIEW_MINUTES_MANUAL} min, mit KI-Vorprüfung ${REVIEW_MINUTES_AI} min, ${STATE_HOURLY_RATE_EUR} €/h Vollkosten (Annahme).`,
];

const shortTitle = (id: string) => DUTIES.find((d) => d.id === id)?.shortTitle ?? id;

function Fn({ n }: { n: number }) {
  return (
    <sup className="ml-0.5 text-[10px] font-normal text-muted">
      <a href={`#quelle-${n}`} className="hover:text-state" aria-label={`Quelle ${n}`}>
        {n}
      </a>
    </sup>
  );
}

function Panel({ title, aside, children, className, sub }: { title: string; sub?: string; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-xl border border-border bg-surface", className)}>
      <header className="flex items-start gap-3 border-b border-border px-5 py-3.5">
        <div>
          <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
          {sub && <p className="mt-0.5 text-[12px] text-muted">{sub}</p>}
        </div>
        {aside && <div className="ml-auto shrink-0">{aside}</div>}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export function DashboardView() {
  const reduce = useReducedMotion();
  const burdens = useMemo(() => dutyBurdens(), []);
  const dups = useMemo(() => duplicateFields(), []);
  const total = burdens.reduce((s, d) => s + d.burdenEUR, 0);
  const onceOnly = dups.reduce((s, d) => s + d.potentialEUR, 0);
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [props, setProps] = useState<ProposalSet | null>(null);
  const [regen, setRegen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      fetch("/api/behoerde/submissions", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/behoerde/proposals", { cache: "no-store" }).then((r) => r.json()),
    ]);
    setItems(a.items);
    setProps(b);
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    const poll = setInterval(() => document.visibilityState === "visible" && fetch("/api/behoerde/submissions").then((r) => r.json()).then((a) => setItems(a.items)), 5000);
    window.addEventListener(REFRESH_EVENT, load);
    return () => {
      clearTimeout(t);
      clearInterval(poll);
      window.removeEventListener(REFRESH_EVENT, load);
    };
  }, [load]);

  async function regenerate() {
    setRegen(true);
    try {
      const r = await fetch("/api/behoerde/proposals", { method: "POST" });
      setProps(await r.json());
    } finally {
      setRegen(false);
    }
  }

  const stats = useMemo(() => {
    if (!items) return null;
    const reviewed = items.filter((i) => i.review);
    const by = { plausibel: 0, prüfen: 0, "nicht plausibel": 0 } as Record<keyof typeof VERDICT_META, number>;
    for (const i of reviewed) by[i.review!.verdict]++;
    return {
      total: items.length,
      open: items.filter((i) => isOpen(i.status)).length,
      reviewed: reviewed.length,
      by,
      autoShare: reviewed.length ? (by.plausibel / reviewed.length) * 100 : 0,
    };
  }, [items]);

  const wieregFilings = FILINGS_PER_YEAR["wiereg-meldung"];
  const top = showAll ? burdens : burdens.slice(0, 5);
  const max = burdens[0].burdenEUR;
  const proposalTotal = props?.proposals.reduce((s, p) => s + p.impactEUR, 0) ?? 0;

  return (
    <div className="mx-auto max-w-[1680px] px-6 pb-16 pt-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-foreground">Deregulierungs-Dashboard</h1>
          <p className="mt-1 max-w-3xl text-[14px] text-muted">
            Wo Melde- und Berichtspflichten Unternehmen am meisten kosten, welche Daten mehrfach abgefragt werden und wo der Staat vereinfachen kann. Auswertung für das
            Staatssekretariat für Deregulierung.
          </p>
        </div>
        <p className="text-[12px] text-muted">
          {burdens.length} Pflichten im Katalog · Stand November 2026
        </p>
      </header>

      <dl className="mt-6 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3">
        {FACTS.map((f) => (
          <div key={f.label} className="flex flex-col bg-state px-5 py-4 text-white">
            <dt className="order-2 mt-1 text-[12.5px] leading-snug text-white/75">
              {f.label}
              <sup className="ml-0.5 text-[10px]">
                <a href={`#quelle-${f.src}`} className="text-white/60 hover:text-white" aria-label={`Quelle ${f.src}`}>
                  {f.src}
                </a>
              </sup>
            </dt>
            <dd className="tabular order-1 text-[26px] font-semibold tracking-tight">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Belastung durch erfasste Pflichten" value={fmtEur(total)} sub="pro Jahr, Unternehmen gesamt" fn={4} />
        <Kpi label="Once-only-Potenzial" value={fmtEur(onceOnly)} sub={`${dups.length} mehrfach abgefragte Datenblöcke`} fn={4} />
        <Kpi
          label="KI-vorgeprüfte Einreichungen"
          value={stats ? fmtPct(stats.total ? (stats.reviewed / stats.total) * 100 : 0) : null}
          sub={stats ? `${stats.reviewed} von ${stats.total} im Portal · ${stats.open} offen` : ""}
        />
        <Kpi
          label="Hochrechnung KI-Vorprüfung WiEReG"
          value={fmtEur(wieregFilings * SAVING_PER_REVIEW_EUR)}
          sub={`${fmtNum(wieregFilings)} Meldungen × ${fmtEur(SAVING_PER_REVIEW_EUR, { exact: true })} Prüfzeit p. a.`}
          fn={5}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <Panel
          className="lg:col-span-7"
          title="Teuerste Pflichten für Unternehmen"
          sub="Jährliche Belastung in Euro – Aufwand je Meldung × Einreichungen pro Jahr"
          aside={
            <button type="button" onClick={() => setShowAll((v) => !v)} className="rounded-md px-2 py-1 text-[12px] font-medium text-state hover:bg-state-soft focus-visible:outline-2 focus-visible:outline-state">
              {showAll ? "Top 5" : `Alle ${burdens.length}`}
            </button>
          }
        >
          <ol className="space-y-3">
            {top.map((d, i) => (
              <li key={d.id}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate">
                    <span className="tabular mr-2 text-muted">{i + 1}</span>
                    <span className="font-medium text-foreground">{d.shortTitle}</span>
                    <span className="ml-2 text-[12px] text-muted">{d.authority.split(/[(;]/)[0].trim()}</span>
                  </span>
                  <span className="tabular shrink-0 font-semibold text-foreground">{fmtEur(d.burdenEUR)}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                    <motion.div
                      className="h-full rounded-full bg-state"
                      initial={reduce ? false : { width: 0 }}
                      animate={{ width: `${Math.max(0.6, (d.burdenEUR / max) * 100)}%` }}
                      transition={{ duration: 0.7, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                  <span className="tabular w-56 shrink-0 text-right text-[11.5px] text-muted">
                    {fmtNum(d.filings)} × {fmtEur(d.estCostEUR, { exact: true })} ({fmtNum(d.estMinutes)} min)
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel className="lg:col-span-5" title="Einreichungen im Portal" sub="Live aus dem Eingangskorb – Ergebnis der KI-Vorprüfung">
          {stats ? (
            <div>
              <div className="flex items-baseline gap-2">
                <span className="tabular text-[32px] font-semibold tracking-tight text-foreground">{fmtPct(stats.autoShare)}</span>
                <span className="text-[13px] text-muted">automatisch als plausibel vorgeprüft</span>
              </div>
              <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Plausibel ${stats.by.plausibel}, prüfen ${stats.by.prüfen}, nicht plausibel ${stats.by["nicht plausibel"]}`}>
                {(Object.keys(VERDICT_META) as (keyof typeof VERDICT_META)[]).map((v) =>
                  stats.by[v] ? (
                    <motion.span
                      key={v}
                      className={clsx("h-full", VERDICT_META[v].tone)}
                      initial={reduce ? false : { width: 0 }}
                      animate={{ width: `${(stats.by[v] / Math.max(1, stats.reviewed)) * 100}%` }}
                      transition={{ duration: 0.6 }}
                    />
                  ) : null,
                )}
              </div>
              <ul className="mt-3 space-y-1.5 text-[13px]">
                {(Object.keys(VERDICT_META) as (keyof typeof VERDICT_META)[]).map((v) => (
                  <li key={v} className="flex items-center gap-2">
                    <span className={clsx("h-2 w-2 rounded-full", VERDICT_META[v].tone)} aria-hidden />
                    <span className="text-foreground">{VERDICT_META[v].label}</span>
                    <span className="tabular ml-auto text-muted">{stats.by[v]}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border pt-4">
                <div>
                  <dt className="text-[12px] text-muted">Eingegangen</dt>
                  <dd className="tabular text-[18px] font-semibold">{stats.total}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-muted">KI-vorgeprüft</dt>
                  <dd className="tabular text-[18px] font-semibold">{stats.reviewed}</dd>
                </div>
                <div>
                  <dt className="text-[12px] text-muted">
                    Prüfzeit gespart
                    <Fn n={5} />
                  </dt>
                  <dd className="tabular text-[18px] font-semibold">{fmtEur(stats.reviewed * SAVING_PER_REVIEW_EUR, { exact: true })}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="space-y-3" aria-hidden>
              <div className="h-8 w-32 animate-pulse rounded bg-surface-2" />
              <div className="h-3 animate-pulse rounded-full bg-surface-2" />
              <div className="h-20 animate-pulse rounded bg-surface-2" />
            </div>
          )}
        </Panel>
      </div>

      <Panel
        className="mt-4"
        title="Doppelabfragen: dieselben Daten, mehrere Pflichten"
        sub="Datenblöcke, die Unternehmen mehreren Stellen erneut melden. Once-only: einmal erfassen, behördenübergreifend weiterverwenden."
        aside={<span className="tabular text-[13px] font-semibold text-foreground">{fmtEur(onceOnly)} p. a.</span>}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-[13px]">
            <caption className="sr-only">Mehrfach abgefragte Datenfelder und Once-only-Potenzial</caption>
            <thead className="text-[12px] text-muted">
              <tr>
                <th scope="col" className="pb-2 pr-3 font-medium">Datenblock</th>
                <th scope="col" className="pb-2 pr-3 font-medium">Abgefragt in</th>
                <th scope="col" className="pb-2 pr-3 text-right font-medium">Pflichten</th>
                <th scope="col" className="pb-2 pr-3 text-right font-medium">Stellen</th>
                <th scope="col" className="w-48 pb-2 text-right font-medium">
                  Potenzial p. a.
                  <Fn n={4} />
                </th>
              </tr>
            </thead>
            <tbody>
              {dups.map((d) => (
                <tr key={d.id} className="border-t border-border align-top">
                  <th scope="row" className="py-2.5 pr-3 font-normal">
                    <span className="font-medium text-foreground">{d.label}</span>
                    <span className="block text-[12px] text-muted">{d.note}</span>
                  </th>
                  <td className="py-2.5 pr-3">
                    <div className="flex flex-wrap gap-1">
                      {d.duties.length > 8 ? (
                        <span className="rounded bg-surface-2 px-1.5 py-px text-[11.5px] text-foreground">nahezu alle Pflichten</span>
                      ) : (
                        d.duties.map((id) => (
                          <span
                            key={id}
                            className={clsx("rounded px-1.5 py-px text-[11.5px]", id === d.primary ? "bg-state text-white" : "bg-surface-2 text-foreground")}
                            title={id === d.primary ? "Primärquelle" : undefined}
                          >
                            {shortTitle(id)}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="tabular py-2.5 pr-3 text-right text-foreground">{d.duties.length}</td>
                  <td className="tabular py-2.5 pr-3 text-right text-foreground">{d.authorities}</td>
                  <td className="py-2.5">
                    <div className="flex items-center justify-end gap-2">
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                        <span className="block h-full rounded-full bg-ok" style={{ width: `${(d.potentialEUR / dups[0].potentialEUR) * 100}%` }} />
                      </span>
                      <span className="tabular w-20 text-right font-medium text-foreground">{fmtEur(d.potentialEUR)}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex items-center gap-2 text-[12px] text-muted">
          <span className="rounded bg-state px-1.5 py-px text-[11px] text-white">Primärquelle</span>
          Stelle, bei der die Daten bereits vorliegen. Potenzial = erneute Meldungen × Erfassungsaufwand je Datenblock.
        </p>
      </Panel>

      <section className="mt-4 overflow-hidden rounded-xl border border-ai/25 bg-surface" aria-labelledby="vorschlaege-h" aria-busy={regen}>
        <header className="flex flex-wrap items-center gap-3 border-b border-ai/15 bg-ai-soft/50 px-5 py-3.5">
          <Sparkles className="h-4 w-4 text-ai" aria-hidden />
          <div>
            <h2 id="vorschlaege-h" className="text-[14px] font-semibold text-foreground">
              Vorschläge zur Vereinfachung
            </h2>
            <p className="text-[12px] text-muted">
              Aus dem Pflichtenkatalog abgeleitet{props ? ` · ${props.model}` : ""}
              {props && props.mode === "llm" ? ` · ${fmtDateTime(props.at)}` : ""}
            </p>
          </div>
          <AiTag className="ml-auto">KI-Vorschlag für das Staatssekretariat</AiTag>
          <button
            type="button"
            onClick={regenerate}
            disabled={regen}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-[12px] font-medium text-foreground hover:border-ai/40 hover:text-ai focus-visible:outline-2 focus-visible:outline-ai disabled:opacity-70"
          >
            {regen ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <RefreshCw className="h-3.5 w-3.5" aria-hidden />}
            {regen ? "KI analysiert Katalog…" : "Neu erstellen"}
          </button>
        </header>
        {!props || regen ? (
          <div className="space-y-4 px-5 py-5" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2">
                <div className="ai-shimmer h-4 w-1/3 rounded" />
                <div className="ai-shimmer h-3 w-5/6 rounded" />
                <div className="ai-shimmer h-3 w-2/3 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <ol className="divide-y divide-border">
              {props.proposals.map((p, i) => (
                <li key={p.title} className="grid gap-4 px-5 py-4 md:grid-cols-[minmax(0,1fr)_180px]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular text-[12px] text-muted">{String(i + 1).padStart(2, "0")}</span>
                      <span className="rounded bg-surface-2 px-1.5 py-px text-[11.5px] font-medium text-foreground">{p.kind}</span>
                      <h3 className="text-[14px] font-semibold text-foreground">{p.title}</h3>
                    </div>
                    <p className="mt-1.5 max-w-[80ch] text-[13px] leading-relaxed text-foreground/90">{p.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {p.duties.map((id) => (
                        <span key={id} className="rounded bg-state-soft px-1.5 py-px text-[11.5px] text-state">
                          {shortTitle(id)}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 flex gap-1.5 text-[12px] text-muted" title={p.legalBasis}>
                      <Scale className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span className="line-clamp-2">{p.legalBasis}</span>
                    </p>
                  </div>
                  <div className="md:text-right">
                    <div className="text-[12px] text-muted">Entlastung geschätzt</div>
                    <div className="tabular text-[20px] font-semibold tracking-tight text-ok">{fmtEur(p.impactEUR)}</div>
                    <div className="text-[12px] text-muted">pro Jahr</div>
                  </div>
                </li>
              ))}
            </ol>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-ai/15 bg-ai-soft/40 px-5 py-3 text-[12px] text-foreground">
              <span>
                KI-Vorschläge sind Arbeitsgrundlage, keine Position der Bundesregierung. Beträge sind Modellrechnungen und vor Verwendung fachlich zu prüfen.
              </span>
              <span className="tabular font-semibold">Summe {fmtEur(proposalTotal)} p. a.</span>
            </footer>
          </>
        )}
      </section>

      <footer className="mt-8 border-t border-border pt-4">
        <h2 className="text-[12px] font-medium text-muted">Quellen und Annahmen</h2>
        <ol className="mt-2 space-y-1 text-[12px] text-muted">
          {SOURCES.map((s, i) => (
            <li key={i} id={`quelle-${i + 1}`} className="flex gap-2">
              <span className="tabular w-3 shrink-0">{i + 1}</span>
              <span>{s}</span>
            </li>
          ))}
        </ol>
      </footer>
    </div>
  );
}

function Kpi({ label, value, sub, fn }: { label: string; value: string | null; sub: string; fn?: number }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-5 py-4">
      <div className="text-[12px] font-medium text-muted">
        {label}
        {fn && <Fn n={fn} />}
      </div>
      {value === null ? (
        <div className="mt-1 h-8 w-24 animate-pulse rounded bg-surface-2" />
      ) : (
        <div className="tabular mt-1 text-[26px] font-semibold tracking-tight text-foreground">{value}</div>
      )}
      <div className="mt-0.5 text-[12px] text-muted">{sub}</div>
    </div>
  );
}
