"use client";

import clsx from "clsx";
import { ArrowRight, Building2, Check, CircleAlert, FileClock, Minus, UserRound } from "lucide-react";
import type { FieldValue, FormData, FormSchema, FormSection, Finding } from "@/lib/types";
import type { Comparison, OwnerCompare } from "@/lib/review";
import { fmtDate } from "./format";
import { SourceTag } from "./ui";

export const fieldDomId = (path: string) => `f-${path.replace(/\[(\d+)\]/g, "-$1").replace(/\./g, "-")}`;

type Sev = Finding["severity"];
export type FieldFlags = Map<string, Sev>;
const SEV_RANK: Record<Sev, number> = { info: 0, warnung: 1, kritisch: 2 };

/** Ordnet Befunde Feldern zu (inkl. übergeordneter Pfade), damit die Daten markiert werden können. */
export function flagsFromFindings(findings: Finding[] = []): FieldFlags {
  const m: FieldFlags = new Map();
  for (const f of findings) {
    if (!f.field || f.severity === "info") continue;
    const parts = f.field.split(".");
    for (let i = parts.length; i > 0; i--) {
      const key = parts.slice(0, i).join(".");
      const prev = m.get(key);
      if (!prev || SEV_RANK[f.severity] > SEV_RANK[prev]) m.set(key, f.severity);
    }
  }
  return m;
}

function display(v: FieldValue["value"] | undefined, type?: string): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "boolean") return v ? "Ja" : "Nein";
  if (type === "percent") return `${v} %`;
  if (type === "date" && typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v)) return fmtDate(v);
  if (type === "number" && typeof v === "number") return new Intl.NumberFormat("de-AT").format(v);
  return String(v);
}

function FlagDot({ sev }: { sev?: Sev }) {
  if (!sev) return null;
  return (
    <span className={clsx("inline-flex items-center", sev === "kritisch" ? "text-crit" : "text-warn")} title={sev === "kritisch" ? "Kritischer Befund" : "Warnung"}>
      <CircleAlert className="h-3.5 w-3.5" aria-hidden />
      <span className="sr-only">{sev === "kritisch" ? "Kritischer Befund" : "Warnung"}</span>
    </span>
  );
}

function Field({ path, label, fv, type, required, flags }: { path: string; label: string; fv?: FieldValue; type?: string; required?: boolean; flags: FieldFlags }) {
  const text = display(fv?.value, type);
  const sev = flags.get(path);
  return (
    <div id={fieldDomId(path)} className="min-w-0 scroll-mt-32 rounded-md">
      <dt className="flex items-center gap-1.5 text-[12px] text-muted">
        {label}
        <FlagDot sev={sev} />
      </dt>
      <dd className="mt-0.5">
        {text ? (
          <span className={clsx("block break-words text-[14px] text-foreground", sev === "kritisch" && "text-crit", sev === "warnung" && "text-warn")}>{text}</span>
        ) : (
          <span className={clsx("block text-[14px]", required ? "font-medium text-crit" : "text-muted")}>{required ? "fehlt" : "–"}</span>
        )}
        {text && fv?.source && (
          <span className="mt-1 block">
            <SourceTag source={fv.source} confidence={fv.confidence} />
          </span>
        )}
      </dd>
    </div>
  );
}

export function SectionCard({ id, title, icon, children, aside }: { id?: string; title: string; icon?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-h` : undefined} className="scroll-mt-32 rounded-xl border border-border bg-surface">
      <header className="flex items-center gap-2 border-b border-border px-5 py-3">
        {icon}
        <h2 id={id ? `${id}-h` : undefined} className="text-[14px] font-semibold text-foreground">
          {title}
        </h2>
        {aside && <div className="ml-auto">{aside}</div>}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

const OWNER_SKIP = new Set(["vorname", "nachname", "anteil", "art"]);

function OwnerCard({ idx, row, section, flags }: { idx: number; row: Record<string, FieldValue>; section: FormSection; flags: FieldFlags }) {
  const path = `${section.id}[${idx}]`;
  const name = [row.vorname?.value, row.nachname?.value].filter(Boolean).join(" ") || `Person ${idx + 1}`;
  const pct = typeof row.anteil?.value === "number" ? row.anteil.value : Number(row.anteil?.value) || null;
  const sev = flags.get(path);
  return (
    <article id={fieldDomId(path)} className={clsx("scroll-mt-32 rounded-lg border bg-surface p-4", sev === "kritisch" ? "border-crit/40" : sev === "warnung" ? "border-warn/40" : "border-border")}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-state-soft text-state" aria-hidden>
          <UserRound className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
            {name}
            <FlagDot sev={sev} />
          </h3>
          <p className="text-[12px] text-muted">
            Wirtschaftliche:r Eigentümer:in · {String(row.art?.value ?? "–")}
            {row.oberster_rechtstraeger?.value ? ` über ${row.oberster_rechtstraeger.value}` : ""}
          </p>
        </div>
        <div className="text-right">
          <div className="tabular text-[20px] font-semibold tracking-tight text-foreground">{pct != null ? `${pct} %` : "–"}</div>
          {row.anteil?.source && <SourceTag source={row.anteil.source} confidence={row.anteil.confidence} />}
        </div>
      </div>
      <ShareBar pct={pct} />
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        {section.fields
          .filter((f) => !OWNER_SKIP.has(f.key))
          .map((f) => (
            <Field
              key={f.key}
              path={`${path}.${f.key}`}
              label={f.label.replace("Art des amtlichen Lichtbildausweises", "Ausweis")}
              fv={row[f.key]}
              type={f.type}
              required={f.required}
              flags={flags}
            />
          ))}
      </dl>
    </article>
  );
}

/** Anteilsbalken mit Markierung der 25-%-Schwelle (§ 2 WiEReG). */
function ShareBar({ pct }: { pct: number | null }) {
  return (
    <div className="mt-3" aria-hidden>
      <div className="relative h-1.5 rounded-full bg-surface-2">
        <span className="absolute inset-y-0 left-0 rounded-full bg-state" style={{ width: `${Math.min(100, pct ?? 0)}%` }} />
        <span className="absolute -top-1 h-3.5 w-px bg-foreground/40" style={{ left: "25%" }} />
      </div>
      <div className="relative mt-1 h-3 text-[10.5px] text-muted">
        <span className="absolute -translate-x-1/2" style={{ left: "25%" }}>
          25 %
        </span>
      </div>
    </div>
  );
}

export function SubmittedData({ form, data, flags }: { form: FormSchema | null; data: FormData; flags: FieldFlags }) {
  if (!form) {
    return (
      <SectionCard title="Gemeldete Daten">
        <dl className="grid grid-cols-2 gap-4">
          {Object.entries(data)
            .filter(([, v]) => !Array.isArray(v))
            .map(([k, v]) => (
              <Field key={k} path={k} label={k} fv={v as FieldValue} flags={flags} />
            ))}
        </dl>
      </SectionCard>
    );
  }
  return (
    <div className="space-y-4">
      {form.sections.map((section) => {
        if (section.repeatable) {
          const rows = (data[section.id] as Record<string, FieldValue>[] | undefined) ?? [];
          if (!rows.length) return null;
          const isOwners = section.id === "eigentuemer";
          return (
            <SectionCard
              key={section.id}
              id={fieldDomId(section.id)}
              title={section.title}
              icon={isOwners ? <UserRound className="h-4 w-4 text-muted" aria-hidden /> : <Building2 className="h-4 w-4 text-muted" aria-hidden />}
              aside={<span className="tabular text-[12px] text-muted">{rows.length} {rows.length === 1 ? "Eintrag" : "Einträge"}</span>}
            >
              <div className={clsx("grid gap-3", isOwners && rows.length > 1 && "xl:grid-cols-2")}>
                {rows.map((row, i) =>
                  isOwners ? (
                    <OwnerCard key={i} idx={i} row={row} section={section} flags={flags} />
                  ) : (
                    <article key={i} id={fieldDomId(`${section.id}[${i}]`)} className="scroll-mt-32 rounded-lg border border-border p-4">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                        {section.fields.map((f) => (
                          <Field key={f.key} path={`${section.id}[${i}].${f.key}`} label={f.label} fv={row[f.key]} type={f.type} required={f.required} flags={flags} />
                        ))}
                      </dl>
                    </article>
                  ),
                )}
              </div>
            </SectionCard>
          );
        }
        const fields = section.fields.filter((f) => {
          const v = data[f.key];
          return f.required || (v && !Array.isArray(v) && v.value !== null && v.value !== "" && v.value !== false);
        });
        if (!fields.length) return null;
        const wide = (k: string) => k.includes("beschreibung") || k.startsWith("erkl_s") || k.startsWith("erkl_r");
        return (
          <SectionCard key={section.id} id={fieldDomId(section.id)} title={section.title}>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
              {fields.map((f) => (
                <div key={f.key} className={clsx(wide(f.key) && "col-span-2 sm:col-span-3")}>
                  <Field path={f.key} label={f.label} fv={data[f.key] as FieldValue | undefined} type={f.type} required={f.required} flags={flags} />
                </div>
              ))}
            </dl>
          </SectionCard>
        );
      })}
    </div>
  );
}

const OWNER_STATUS: Record<OwnerCompare["status"], { label: string; cls: string }> = {
  bestätigt: { label: "wie bisher gemeldet", cls: "bg-surface-2 text-muted" },
  neu: { label: "neu", cls: "bg-state-soft text-state" },
  geändert: { label: "geändert", cls: "bg-state-soft text-state" },
  abweichend: { label: "abweichend", cls: "bg-crit-soft text-crit" },
  "nicht gemeldet": { label: "nicht gemeldet", cls: "bg-crit-soft text-crit" },
  entfällt: { label: "entfällt", cls: "bg-surface-2 text-muted" },
};

function Pct({ v, strong }: { v: number | null; strong?: boolean }) {
  return <span className={clsx("tabular", strong ? "font-semibold text-foreground" : "text-muted")}>{v == null ? "–" : `${v} %`}</span>;
}

export function ComparisonPanel({ comparison, onJump }: { comparison: Comparison; onJump: (field?: string) => void }) {
  const diffs = comparison.rows.filter((r) => r.status !== "gleich").length;
  return (
    <SectionCard
      id="abgleich"
      title="Gemeldet vs. Register"
      icon={<FileClock className="h-4 w-4 text-muted" aria-hidden />}
      aside={
        <span className={clsx("text-[12px]", diffs ? "font-medium text-crit" : "text-ok")}>
          {diffs ? `${diffs} ${diffs === 1 ? "Abweichung" : "Abweichungen"}` : "keine Abweichungen bei Stammdaten"}
        </span>
      }
    >
      <table className="w-full text-left text-[13px]">
        <caption className="sr-only">Abgleich der gemeldeten Stammdaten mit dem Register</caption>
        <thead>
          <tr className="text-[12px] text-muted">
            <th scope="col" className="w-[24%] pb-2 font-medium">Angabe</th>
            <th scope="col" className="w-[33%] pb-2 font-medium">Gemeldet</th>
            <th scope="col" className="pb-2 font-medium">Register{comparison.fn ? ` (${comparison.fn})` : ""}</th>
            <th scope="col" className="w-8 pb-2"><span className="sr-only">Abgleich</span></th>
          </tr>
        </thead>
        <tbody>
          {comparison.rows.map((r) => {
            const bad = r.status === "abweichend" || r.status === "fehlt";
            return (
              <tr key={r.label} className="border-t border-border">
                <th scope="row" className="py-2 pr-3 align-top font-normal text-muted">
                  <button type="button" onClick={() => onJump(r.field)} className="text-left hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-state">
                    {r.label}
                  </button>
                </th>
                <td className={clsx("py-2 pr-3 align-top", bad ? "font-medium text-crit" : "text-foreground")}>{r.reported}</td>
                <td className="py-2 pr-3 align-top text-foreground">
                  {r.register}
                  <span className="block text-[11px] text-muted">{r.source}</span>
                </td>
                <td className="py-2 align-top">
                  {r.status === "gleich" ? (
                    <Check className="h-4 w-4 text-ok" aria-label="übereinstimmend" />
                  ) : bad ? (
                    <CircleAlert className="h-4 w-4 text-crit" aria-label={r.status} />
                  ) : (
                    <Minus className="h-4 w-4 text-muted" aria-label={r.status} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {comparison.owners.length > 0 && (
        <div className="mt-5">
          <h3 className="text-[12px] font-medium text-muted">Wirtschaftliche Eigentümer – Anteile</h3>
          <div className="mt-2 overflow-hidden rounded-lg border border-border">
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">Gemeldete Anteile im Vergleich zu WiEReG-Register und Firmenbuch</caption>
              <thead className="bg-surface-2/60 text-[12px] text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">Person</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">WiEReG bisher</th>
                  <th scope="col" className="w-6 px-0 py-2" aria-hidden />
                  <th scope="col" className="px-3 py-2 text-right font-medium">Gemeldet</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Firmenbuch</th>
                  <th scope="col" className="px-3 py-2 font-medium">Abgleich</th>
                </tr>
              </thead>
              <tbody>
                {comparison.owners.map((o) => {
                  const st = OWNER_STATUS[o.status];
                  const fbChanged = o.firmenbuchPct != null && o.firmenbuchCurrentPct != null && o.firmenbuchPct !== o.firmenbuchCurrentPct;
                  return (
                    <tr key={o.name} className="border-t border-border">
                      <th scope="row" className="px-3 py-2.5 align-top font-normal">
                        <button type="button" onClick={() => onJump(o.field)} className="text-left font-medium text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-state">
                          {o.name}
                        </button>
                        <span className="block text-[11px] text-muted">
                          {o.type ?? ""}
                          {o.via ? ` über ${o.via}` : ""}
                        </span>
                      </th>
                      <td className="px-3 py-2.5 text-right align-top"><Pct v={o.wieregPct} /></td>
                      <td className="px-0 py-2.5 align-top text-muted"><ArrowRight className="mt-0.5 h-3.5 w-3.5" aria-hidden /></td>
                      <td className="px-3 py-2.5 text-right align-top"><Pct v={o.reportedPct} strong /></td>
                      <td className="px-3 py-2.5 text-right align-top">
                        <Pct v={o.firmenbuchPct} />
                        {fbChanged && <span className="tabular block text-[11px] text-muted">eingetragen {o.firmenbuchCurrentPct} %</span>}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <span className={clsx("inline-block whitespace-nowrap rounded px-1.5 py-px text-[11.5px] font-medium", st.cls)}>{st.label}</span>
                        {o.note && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{o.note}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {comparison.pendingNote && (
        <p className="mt-4 flex gap-2 rounded-lg bg-state-soft px-3 py-2.5 text-[12.5px] leading-relaxed text-state">
          <FileClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          {comparison.pendingNote}
        </p>
      )}
    </SectionCard>
  );
}
