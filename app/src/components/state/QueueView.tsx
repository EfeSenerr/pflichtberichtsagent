"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import clsx from "clsx";
import { ArrowDownWideNarrow, ChevronRight, Inbox, Sparkles } from "lucide-react";
import type { QueueItem } from "@/app/behoerde/_lib/view";
import { isDone, isOpen } from "@/app/behoerde/_lib/view";
import { SAVING_PER_REVIEW_EUR } from "@/app/behoerde/_lib/dereg";
import { fmtDateTime, fmtDuration, fmtEur, fmtPct, fmtRelative, fmtTime } from "./format";
import { REFRESH_EVENT } from "./SubNav";
import { RiskBar, StatusPill, VerdictBadge } from "./ui";

type Filter = "offen" | "rueckfrage" | "erledigt" | "alle";
const FILTERS: { id: Filter; label: string; test: (i: QueueItem) => boolean }[] = [
  { id: "offen", label: "Zu prüfen", test: (i) => isOpen(i.status) },
  { id: "rueckfrage", label: "Rückfrage", test: (i) => i.status === "rueckfrage" },
  { id: "erledigt", label: "Erledigt", test: (i) => isDone(i.status) },
  { id: "alle", label: "Alle", test: () => true },
];
type Sort = "eingang" | "risiko";

const NEW_WINDOW_MS = 30 * 60_000;

export function QueueView() {
  const [items, setItems] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>("offen");
  const [sort, setSort] = useState<Sort>("eingang");
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const known = useRef<Set<string> | null>(null);
  const [arrived, setArrived] = useState<Set<string>>(new Set());
  const reduce = useReducedMotion();

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/behoerde/submissions", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { items: QueueItem[] };
      if (known.current) {
        const fresh = data.items.filter((i) => !known.current!.has(i.id)).map((i) => i.id);
        if (fresh.length) setArrived((s) => new Set([...s, ...fresh]));
      }
      known.current = new Set(data.items.map((i) => i.id));
      setItems(data.items);
      setError(false);
      setNow(Date.now());
      setUpdatedAt(Date.now());
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 3000);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const onRefresh = () => {
      known.current = null;
      setArrived(new Set());
      load();
    };
    window.addEventListener(REFRESH_EVENT, onRefresh);
    return () => {
      clearTimeout(first);
      clearInterval(poll);
      clearInterval(tick);
      window.removeEventListener(REFRESH_EVENT, onRefresh);
    };
  }, [load]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, items?.filter(f.test).length ?? 0])) as Record<Filter, number>, [items]);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)!;
    const list = (items ?? []).filter(f.test);
    return sort === "risiko"
      ? [...list].sort((a, b) => (b.review?.riskScore ?? 101) - (a.review?.riskScore ?? 101))
      : list;
  }, [items, filter, sort]);

  const isNew = (i: QueueItem) => arrived.has(i.id) || (isOpen(i.status) && now - new Date(i.submittedAt).getTime() < NEW_WINDOW_MS);

  return (
    <div className="mx-auto max-w-[1680px] px-6 pb-16 pt-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-foreground">Eingangskorb</h1>
          <p className="mt-1 text-[14px] text-muted">Meldungen an das Register der wirtschaftlichen Eigentümer und Offenlegungen – von der KI vorgeprüft, von Ihnen entschieden.</p>
        </div>
        <LiveIndicator updatedAt={updatedAt} error={error} />
      </header>

      <Kpis items={items} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Fälle filtern" className="flex items-center gap-1 rounded-lg bg-surface-2 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              role="tab"
              type="button"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={clsx(
                "flex items-center gap-2 rounded-md px-3 py-1.5 text-[13px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-state/40",
                filter === f.id ? "bg-surface text-foreground shadow-sm ring-1 ring-border" : "text-muted hover:text-foreground",
              )}
            >
              {f.label}
              <span className={clsx("tabular rounded px-1.5 text-[11px]", filter === f.id ? "bg-state-soft text-state" : "bg-border/60 text-muted")}>{counts[f.id]}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setSort((s) => (s === "eingang" ? "risiko" : "eingang"))}
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
          aria-label={`Sortierung: ${sort === "eingang" ? "nach Eingang" : "nach Risiko"}. Umschalten`}
        >
          <ArrowDownWideNarrow className="h-4 w-4" aria-hidden />
          Sortiert nach <span className="font-medium text-foreground">{sort === "eingang" ? "Eingang" : "Risiko"}</span>
        </button>
      </div>

      <div className="mt-3 overflow-hidden rounded-xl border border-border bg-surface">
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="sr-only">Einreichungen im Eingangskorb</caption>
          <thead>
            <tr className="border-b border-border bg-surface-2/50 text-[12px] text-muted">
              <th scope="col" className="py-2.5 pl-5 pr-3 font-medium">Einreichung</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Unternehmen</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Meldung</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Eingegangen</th>
              <th scope="col" className="px-3 py-2.5 font-medium">KI-Vorprüfung</th>
              <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
              <th scope="col" className="w-10 py-2.5 pr-4"><span className="sr-only">Öffnen</span></th>
            </tr>
          </thead>
          <tbody>
            {items === null ? (
              <SkeletonRows />
            ) : (
              <AnimatePresence initial={false}>
                {visible.map((i) => (
                  <motion.tr
                    key={i.id}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? undefined : { opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className={clsx(
                      "group relative border-b border-border last:border-b-0 transition-colors hover:bg-state-soft/40",
                      arrived.has(i.id) && "bg-ai-soft/40",
                    )}
                  >
                    <td className="py-3.5 pl-5 pr-3 align-middle">
                      <Link
                        href={`/behoerde/fall/${i.id}`}
                        className="font-mono text-[12.5px] font-medium text-state outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-state/50"
                      >
                        {i.id}
                      </Link>
                      <div className="mt-0.5 text-[12px] text-muted">{i.meldungsart ?? "–"}</div>
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">{i.companyName}</span>
                        {isNew(i) && (
                          <span className="rounded bg-brand px-1.5 py-px text-[10.5px] font-semibold uppercase tracking-wide text-white">Neu</span>
                        )}
                      </div>
                      <div className="tabular mt-0.5 text-[12px] text-muted">{i.fn}</div>
                    </td>
                    <td className="px-3 py-3.5 align-middle text-foreground">{i.dutyShort}</td>
                    <td className="px-3 py-3.5 align-middle">
                      <time dateTime={i.submittedAt} title={fmtDateTime(i.submittedAt)} className="text-foreground">
                        {fmtRelative(i.submittedAt, now)}
                      </time>
                      <div className="tabular mt-0.5 text-[12px] text-muted">{fmtDateTime(i.submittedAt)}</div>
                    </td>
                    <td className="px-3 py-3.5 align-middle">
                      {i.review ? (
                        <div className="flex items-center gap-3">
                          <span className="w-[118px]"><VerdictBadge verdict={i.review.verdict} /></span>
                          <RiskBar score={i.review.riskScore} />
                          <FindingCounts counts={i.review.counts} />
                        </div>
                      ) : i.reviewRunning ? (
                        <span className="ai-shimmer inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[12px] font-medium text-ai" role="status">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden />
                          KI prüft…
                        </span>
                      ) : (
                        <span className="text-muted">–</span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 align-middle"><StatusPill status={i.status} /></td>
                    <td className="py-3.5 pr-4 align-middle text-muted">
                      <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:text-state" aria-hidden />
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            )}
          </tbody>
        </table>
        {items !== null && visible.length === 0 && <EmptyState filter={filter} />}
      </div>
      <p className="mt-3 text-[12px] text-muted">
        Die KI-Vorprüfung ist eine Empfehlung. Jede Entscheidung trifft die Sachbearbeitung; alle Schritte werden im Verlauf protokolliert.
      </p>
    </div>
  );
}

function FindingCounts({ counts }: { counts: Record<"kritisch" | "warnung" | "info", number> }) {
  const parts = [
    { n: counts.kritisch, cls: "bg-crit", label: "kritisch" },
    { n: counts.warnung, cls: "bg-warn", label: "Warnungen" },
  ].filter((p) => p.n > 0);
  if (!parts.length) return <span className="text-[12px] text-muted">keine Auffälligkeiten</span>;
  return (
    <span className="flex items-center gap-2.5 text-[12px] text-muted">
      {parts.map((p) => (
        <span key={p.label} className="tabular inline-flex items-center gap-1">
          <span className={clsx("h-1.5 w-1.5 rounded-full", p.cls)} aria-hidden />
          {p.n} {p.label}
        </span>
      ))}
    </span>
  );
}

function LiveIndicator({ updatedAt, error }: { updatedAt: number | null; error: boolean }) {
  return (
    <div className="flex items-center gap-2 text-[12px] text-muted" aria-live="polite">
      <span className="relative flex h-2 w-2" aria-hidden>
        {!error && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-50 motion-reduce:animate-none" />}
        <span className={clsx("relative inline-flex h-2 w-2 rounded-full", error ? "bg-crit" : "bg-ok")} />
      </span>
      {error ? "Verbindung unterbrochen – neuer Versuch in 3 s" : updatedAt ? `Live · aktualisiert ${fmtTime(updatedAt)}` : "Verbinde…"}
    </div>
  );
}

function Kpis({ items }: { items: QueueItem[] | null }) {
  const k = useMemo(() => {
    if (!items) return null;
    const open = items.filter((i) => isOpen(i.status));
    const critical = open.filter((i) => (i.review?.counts.kritisch ?? 0) > 0).length;
    const decided = items.filter((i) => i.decision);
    const avgMs = decided.length
      ? decided.reduce((s, i) => s + (new Date(i.decision!.at).getTime() - new Date(i.submittedAt).getTime()), 0) / decided.length
      : null;
    const reviewed = items.filter((i) => i.review).length;
    return { open: open.length, critical, avgMs, decided: decided.length, reviewed, total: items.length, saved: reviewed * SAVING_PER_REVIEW_EUR };
  }, [items]);

  const tiles = [
    { label: "Offene Fälle", value: k ? String(k.open) : null, sub: k ? (k.critical ? `davon ${k.critical} mit kritischem Befund` : "keine kritischen Befunde") : "" },
    { label: "Ø Bearbeitungszeit", value: k ? (k.avgMs ? fmtDuration(k.avgMs) : "–") : null, sub: k ? `Eingang bis Entscheidung · ${k.decided} Fälle` : "" },
    { label: "KI-vorgeprüft", value: k ? fmtPct(k.total ? (k.reviewed / k.total) * 100 : 0) : null, sub: k ? `${k.reviewed} von ${k.total} Einreichungen` : "" },
    { label: "Eingesparte Prüfzeit", value: k ? fmtEur(k.saved, { exact: true }) : null, sub: `${fmtEur(SAVING_PER_REVIEW_EUR, { exact: true })} je Fall · Annahme 15 min à 65 €/h` },
  ];

  return (
    <dl className="mt-6 grid grid-cols-2 divide-border overflow-hidden rounded-xl border border-border bg-surface lg:grid-cols-4 lg:divide-x">
      {tiles.map((t, idx) => (
        <div key={t.label} className={clsx("px-5 py-4", idx < 2 && "border-b border-border lg:border-b-0", idx % 2 === 0 && "border-r border-border lg:border-r-0")}>
          <dt className="text-[12px] font-medium text-muted">{t.label}</dt>
          <dd className="mt-1">
            {t.value === null ? (
              <span className="block h-7 w-16 animate-pulse rounded bg-surface-2" />
            ) : (
              <span className="tabular text-[26px] font-semibold tracking-tight text-foreground">{t.value}</span>
            )}
            <span className="mt-0.5 block text-[12px] text-muted">{t.sub}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }, (_, r) => (
        <tr key={r} className="border-b border-border last:border-b-0" aria-hidden>
          {[96, 160, 110, 90, 200, 80, 16].map((w, c) => (
            <td key={c} className={clsx("py-4", c === 0 ? "pl-5 pr-3" : "px-3")}>
              <span className="block h-3 animate-pulse rounded bg-surface-2" style={{ width: w }} />
              {c < 4 && <span className="mt-2 block h-2.5 animate-pulse rounded bg-surface-2/70" style={{ width: w * 0.6 }} />}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function EmptyState({ filter }: { filter: Filter }) {
  const text: Record<Filter, [string, string]> = {
    offen: ["Keine offenen Fälle", "Neue Einreichungen erscheinen hier automatisch, sobald ein Unternehmen meldet. Die KI-Vorprüfung startet sofort."],
    rueckfrage: ["Keine offenen Rückfragen", "Fälle, zu denen Sie das Unternehmen um Ergänzung gebeten haben, sammeln sich hier."],
    erledigt: ["Noch nichts erledigt", "Genehmigte und abgelehnte Fälle werden hier mit Entscheidung und Verlauf archiviert."],
    alle: ["Der Eingangskorb ist leer", "Setzen Sie die Demo zurück, um die Beispielfälle zu laden."],
  };
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-state-soft text-state">
        <Inbox className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-3 text-[14px] font-medium text-foreground">{text[filter][0]}</p>
      <p className="mt-1 max-w-sm text-[13px] text-muted">{text[filter][1]}</p>
    </div>
  );
}
