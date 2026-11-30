"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUpRight, Check, ChevronDown, ChevronsUpDown, FileText, Landmark, ListChecks } from "lucide-react";
import clsx from "clsx";
import { COMPANIES, getCompany } from "@/data/companies";
import { sizeClass } from "@/data/duties";
import type { DutyItem, DutyStatus } from "@/lib/agent/types";
import { daysBetween, fmtDate, fmtEUR, fmtNum, relativeDays, shortLegal, todayISO } from "@/lib/agent/format";

const initials = (name: string) =>
  name
    .replace(/\b(GmbH|AG|OG|KG|e\.U\.|FlexCo)\b/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");

function CompanySwitcher({ companyId, onChange }: { companyId: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Unternehmen wechseln"
        className="grid h-7 w-7 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
      >
        <ChevronsUpDown className="h-4 w-4" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            aria-label="Unternehmen"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 z-20 mt-1 w-72 rounded-lg border border-border bg-surface p-1 shadow-[0_8px_24px_-8px_rgba(28,27,25,0.18)]"
          >
            <li className="px-2 pt-1.5 pb-1 text-[11px] text-muted">Demo: Unternehmen wechseln</li>
            {COMPANIES.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c.id === companyId}
                  onClick={() => {
                    setOpen(false);
                    if (c.id !== companyId) onChange(c.id);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-surface-2 text-[10px] font-semibold text-muted">{initials(c.name)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-[11px] text-muted">
                      {c.seat} · {c.oenace.label}
                    </span>
                  </span>
                  {c.id === companyId && <Check className="h-3.5 w-3.5 text-foreground" />}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

function Source({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] text-state/80" title={`Quelle: ${name}`}>
      <Landmark className="h-3 w-3" aria-hidden />
      {name}
    </span>
  );
}

export function CompanyCard({ companyId, onChange }: { companyId: string; onChange: (id: string) => void }) {
  const c = getCompany(companyId)!;
  const cells: { k: string; v: string; src: string; wide?: boolean }[] = [
    { k: "Firmenbuchnummer", v: c.firmenbuchNr, src: c.sources.firmenbuchNr },
    { k: "UID", v: c.uid, src: c.sources.uid },
    { k: "Beschäftigte", v: fmtNum(c.employees), src: c.sources.employees },
    { k: "Umsatz", v: fmtEUR(c.revenueEUR), src: c.sources.revenueEUR },
    { k: "Branche (ÖNACE)", v: `${c.oenace.code} · ${c.oenace.label}`, src: c.sources.oenace, wide: true },
    { k: "Größenklasse", v: `${sizeClass(c)} nach § 221 UGB`, src: "Firmenbuch", wide: true },
  ];
  const registers = new Set(Object.values(c.sources)).size;
  return (
    <section aria-label="Unternehmensprofil" className="rounded-xl border border-border bg-surface">
      <div className="flex items-start gap-3 px-4 pt-4 pb-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-foreground text-[13px] font-semibold tracking-wide text-white">{initials(c.name)}</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] leading-tight font-semibold tracking-tight">{c.name}</h2>
          <p className="mt-0.5 truncate text-[12px] text-muted">
            {c.legalForm} · {c.address}
          </p>
        </div>
        <CompanySwitcher companyId={companyId} onChange={onChange} />
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-border px-4 py-3">
        {cells.map(({ k, v, src, wide }) => (
          <div key={k} className={clsx("min-w-0", wide && "col-span-2")}>
            <dt className="flex items-center justify-between gap-2 text-[11px] text-muted">
              {k}
            </dt>
            <dd className="mt-px truncate text-[13px] font-medium tabular" title={v}>
              {v}
            </dd>
            <dd>
              <Source name={src} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="flex items-start gap-1.5 border-t border-border px-4 py-2.5 text-[11.5px] leading-snug text-muted">
        <Check className="mt-px h-3.5 w-3.5 shrink-0 text-ok" aria-hidden />
        Aus {registers} staatlichen Registern übernommen. Sie müssen nichts davon eingeben.
      </p>
    </section>
  );
}

const STATUS: Record<DutyStatus, { label: string; cls: string; dot: string }> = {
  fällig: { label: "fällig", cls: "bg-crit-soft text-crit", dot: "bg-crit" },
  offen: { label: "offen", cls: "bg-surface-2 text-muted", dot: "bg-muted/50" },
  erledigt: { label: "erledigt", cls: "bg-ok-soft text-ok", dot: "bg-ok" },
  eingereicht: { label: "eingereicht", cls: "bg-state-soft text-state", dot: "bg-state" },
  rückfrage: { label: "Rückfrage", cls: "bg-warn-soft text-warn", dot: "bg-warn" },
};

export function StatusChip({ status }: { status: DutyStatus }) {
  const s = STATUS[status];
  return <span className={clsx("inline-flex h-5 shrink-0 items-center rounded px-1.5 text-[11px] font-medium", s.cls)}>{s.label}</span>;
}

function DutyRow({ d, onPrepare }: { d: DutyItem; onPrepare?: (d: DutyItem) => void }) {
  const [open, setOpen] = useState(false);
  const days = d.nextDeadline ? daysBetween(todayISO(), d.nextDeadline) : undefined;
  const urgent = d.status === "fällig";
  return (
    <li className="border-b border-border/70 last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="group flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition-colors hover:bg-surface-2/60 focus-visible:bg-surface-2 focus-visible:outline-none"
      >
        <span className={clsx("mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full", STATUS[d.status].dot)} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13px] font-medium">{d.shortTitle}</span>
            {d.applies === "prüfen" && <span className="rounded bg-warn-soft px-1 text-[10.5px] text-warn">prüfen</span>}
          </span>
          <span className={clsx("mt-0.5 block text-[11.5px] tabular", urgent ? "text-crit" : "text-muted")}>
            {d.nextDeadline ? `${fmtDate(d.nextDeadline)} · ${days !== undefined ? relativeDays(days) : ""}` : d.frequency}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <StatusChip status={d.status} />
          <span className="text-[11px] text-muted tabular">{fmtEUR(d.annualCostEUR)}/J.</span>
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-2 px-4 pb-3 pl-8 text-[12px] leading-relaxed text-muted">
              <p className="text-foreground/85">{d.reason}</p>
              <p>
                {d.authority} · {d.frequency}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {d.url && (
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-state underline decoration-state/30 underline-offset-2 hover:decoration-state"
                  >
                    {shortLegal(d.legalBasis)}
                    <ArrowUpRight className="h-3 w-3" aria-hidden />
                  </a>
                )}
                {d.formId && onPrepare && d.status !== "erledigt" && (
                  <button
                    type="button"
                    onClick={() => onPrepare(d)}
                    className="ml-auto inline-flex h-6 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11.5px] font-medium text-foreground hover:bg-surface-2"
                  >
                    <FileText className="h-3 w-3" aria-hidden /> Vorbereiten
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

export function DutyList({
  duties,
  loading,
  onDiscover,
  onPrepare,
  disabled,
}: {
  duties: DutyItem[] | null;
  loading: boolean;
  onDiscover: () => void;
  onPrepare: (d: DutyItem) => void;
  disabled?: boolean;
}) {
  const reduce = useReducedMotion();
  const [showNo, setShowNo] = useState(false);
  const { yes, no, total, due } = useMemo(() => {
    const yes = (duties ?? []).filter((d) => d.applies !== "nein");
    const no = (duties ?? []).filter((d) => d.applies === "nein");
    return { yes, no, total: yes.reduce((a, d) => a + d.annualCostEUR, 0), due: yes.filter((d) => d.status === "fällig" || d.status === "rückfrage").length };
  }, [duties]);

  return (
    <section aria-label="Meine Pflichten" className="rounded-xl border border-border bg-surface">
      <header className="flex items-baseline justify-between gap-2 px-4 pt-3.5 pb-2.5">
        <h2 className="text-[13.5px] font-semibold">Meine Pflichten</h2>
        {duties && (
          <span className="text-[11.5px] text-muted tabular">
            {yes.length} zutreffend{due ? ` · ${due} dringend` : ""}
          </span>
        )}
      </header>

      {!duties && loading && (
        <ul className="space-y-0 border-t border-border" aria-label="Pflichten werden ermittelt">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="flex items-center gap-3 border-b border-border/70 px-4 py-3 last:border-b-0">
              <span className="ai-shimmer h-3 flex-1 rounded" style={{ maxWidth: `${70 - i * 6}%` }} />
              <span className="ai-shimmer h-4 w-12 rounded" />
            </li>
          ))}
        </ul>
      )}

      {!duties && !loading && (
        <div className="border-t border-border px-4 py-5">
          <p className="text-[12.5px] leading-relaxed text-muted">
            Der Agent gleicht den staatlichen Pflichtenkatalog mit Ihren Registerdaten ab – mit Rechtsgrundlage, Frist und Aufwand.
          </p>
          <button
            type="button"
            onClick={onDiscover}
            disabled={disabled}
            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg bg-foreground px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:opacity-50"
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden /> Pflichten ermitteln
          </button>
        </div>
      )}

      {duties && (
        <>
          <motion.ul
            className="border-t border-border"
            initial={reduce ? false : "hidden"}
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.035 } } }}
          >
            {yes.map((d) => (
              <motion.div key={d.id} variants={{ hidden: { opacity: 0, y: 4 }, show: { opacity: 1, y: 0 } }}>
                <DutyRow d={d} onPrepare={onPrepare} />
              </motion.div>
            ))}
          </motion.ul>
          <div className="flex items-baseline justify-between border-t border-border px-4 py-2.5 text-[12px]">
            <span className="text-muted">Aufwand ohne Agent</span>
            <span className="font-medium tabular">≈ {fmtEUR(total)} / Jahr</span>
          </div>
          {no.length > 0 && (
            <div className="border-t border-border">
              <button
                type="button"
                onClick={() => setShowNo((s) => !s)}
                aria-expanded={showNo}
                className="flex w-full items-center justify-between px-4 py-2.5 text-[12px] text-muted hover:text-foreground focus-visible:outline-none focus-visible:text-foreground"
              >
                {no.length} {no.length === 1 ? "Pflicht trifft" : "Pflichten treffen"} nicht zu
                <ChevronDown className={clsx("h-3.5 w-3.5 transition-transform", showNo && "rotate-180")} aria-hidden />
              </button>
              <AnimatePresence initial={false}>
                {showNo && (
                  <motion.ul
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    {no.map((d) => (
                      <li key={d.id} className="px-4 pb-2.5 text-[12px] leading-snug">
                        <span className="font-medium text-foreground/80 line-through decoration-muted/40">{d.shortTitle}</span>
                        <span className="mt-0.5 block text-muted">{d.reason}</span>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          )}
        </>
      )}
    </section>
  );
}
