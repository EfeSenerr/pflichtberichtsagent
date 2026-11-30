"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertCircle, Building2, CalendarClock, Check, CircleAlert, FileCheck2, Info, Pencil, Send, UserRound } from "lucide-react";
import clsx from "clsx";
import type { FieldValue, FormField, FormSection } from "@/lib/types";
import { getForm } from "@/data/forms";
import type { FormState } from "@/lib/agent/types";
import { applyUpdates, rowName, validateForm, type CapitalSegment, type Validation } from "@/lib/agent/form";
import { daysBetween, fmtDate, fmtNum, fmtPct, relativeDays, todayISO } from "@/lib/agent/format";
import { ProvenanceBadge } from "./Provenance";

const isEmpty = (v?: FieldValue) => !v || v.value === null || v.value === "";

export function displayValue(field: FormField, v?: FieldValue): string {
  if (isEmpty(v)) return "";
  const x = v!.value;
  switch (field.type) {
    case "date":
      return fmtDate(String(x));
    case "percent":
      return typeof x === "number" ? fmtPct(x) : String(x);
    case "number":
      return typeof x === "number" ? fmtNum(x) : String(x);
    case "checkbox":
      return x ? "Ja" : "Nein";
    default:
      return String(x);
  }
}

const SEG_COLORS = ["bg-state", "bg-state/65", "bg-state/40", "bg-state/25", "bg-state/15"];

export function ShareBar({ segments, total }: { segments: CapitalSegment[]; total: number }) {
  const reduce = useReducedMotion();
  const rest = Math.max(0, 100 - total);
  const ok = Math.abs(total - 100) < 0.5;
  return (
    <div>
      <div className="flex items-baseline justify-between text-[12px]">
        <span className="font-medium">Kapital und Stimmrechte</span>
        <span className={clsx("tabular font-medium", ok ? "text-ok" : total > 100.5 ? "text-crit" : "text-warn")}>
          {ok && <Check className="mr-0.5 inline h-3.5 w-3.5 -translate-y-px" aria-hidden />}
          {fmtPct(total)} von 100 %
        </span>
      </div>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`Anteile: ${segments.map((s) => `${s.label} ${s.pct} %`).join(", ")}`}>
        {segments.map((s, i) => (
          <motion.div
            key={s.label}
            className={clsx("h-full border-r-2 border-surface last:border-r-0", SEG_COLORS[i % SEG_COLORS.length])}
            initial={reduce ? false : { width: 0 }}
            animate={{ width: `${Math.min(100, s.pct)}%` }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
        ))}
        {rest > 0.5 && <div className="h-full flex-1 bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgba(0,0,0,0.06)_4px_6px)]" />}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-muted">
        {segments.map((s, i) => (
          <li key={s.label} className="inline-flex items-center gap-1.5">
            <span className={clsx("h-2 w-2 rounded-sm", SEG_COLORS[i % SEG_COLORS.length])} aria-hidden />
            {s.label} <span className="tabular text-foreground">{fmtPct(s.pct)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type EditTarget = { field: FormField; section?: string; row?: number };

function FieldRow({
  field,
  value,
  path,
  missing,
  flash,
  version,
  onEdit,
  reading,
  compact,
}: {
  field: FormField;
  value?: FieldValue;
  path: string;
  missing: boolean;
  flash: boolean;
  version: number;
  onEdit: (v: string | boolean) => void;
  reading: boolean;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement & HTMLSelectElement>(null);
  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);
  const shown = displayValue(field, value);
  const start = () => {
    if (field.type === "checkbox") return onEdit(!value?.value);
    const raw = value?.value;
    setDraft(raw === null || raw === undefined ? "" : field.type === "date" ? String(raw) : String(raw));
    setEditing(true);
  };
  const commit = () => {
    setEditing(false);
    if (draft.trim() !== String(value?.value ?? "")) onEdit(draft.trim());
  };
  return (
    <div
      data-path={path}
      className={clsx(
        "group relative isolate -mx-2 grid items-center gap-x-3 rounded-md px-2 py-[5px]",
        compact ? "grid-cols-[112px_minmax(0,1fr)]" : "grid-cols-[136px_minmax(0,1fr)]",
        missing && !reading && "bg-crit-soft/60",
      )}
    >
      {flash && !reduce && (
        <motion.span
          key={version}
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 rounded-md bg-ai-soft ring-1 ring-ai/25"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 2.2, ease: "easeOut", delay: 0.2 }}
        />
      )}
      <span className={clsx("text-[12px] leading-snug", missing && !reading ? "font-medium text-crit" : "text-muted")}>
        {field.label}
        {field.required && missing && <span className="sr-only"> (Pflichtfeld fehlt)</span>}
      </span>
      {editing ? (
        <span className="flex min-w-0 items-center gap-1.5">
          {field.type === "select" ? (
            <select
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
              aria-label={field.label}
              className="h-7 min-w-0 flex-1 rounded-md border border-foreground/30 bg-surface px-1.5 text-[13px] outline-none focus:border-state"
            >
              <option value="">– bitte wählen –</option>
              {field.options?.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            <input
              ref={inputRef}
              type={field.type === "date" ? "date" : "text"}
              inputMode={field.type === "percent" || field.type === "number" ? "decimal" : undefined}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") setEditing(false);
              }}
              aria-label={field.label}
              placeholder={field.help}
              className="h-7 min-w-0 flex-1 rounded-md border border-foreground/30 bg-surface px-2 text-[13px] outline-none focus:border-state"
            />
          )}
        </span>
      ) : (
        <span className="flex min-w-0 items-center justify-between gap-2">
          {reading && missing ? (
            <span className="ai-shimmer h-3.5 w-28 rounded" aria-label="wird gelesen" />
          ) : (
            <button
              type="button"
              onClick={start}
              title={shown ? `${field.label} bearbeiten` : `${field.label} eingeben`}
              className={clsx(
                "flex min-w-0 items-center gap-1 rounded text-left text-[13px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-state",
                shown ? "text-foreground" : missing ? "text-crit" : "text-muted/70",
              )}
            >
              <span className={clsx(shown && /\s/.test(shown) ? "line-clamp-2 break-words" : "truncate", field.type === "percent" || field.type === "date" || field.type === "number" ? "tabular" : "")}>
                {shown || (missing ? "fehlt – ergänzen" : "–")}
              </span>
              <Pencil className="h-3 w-3 shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100" aria-hidden />
            </button>
          )}
          {!isEmpty(value) && <ProvenanceBadge source={value!.source} className="max-w-[128px] shrink-0" />}
        </span>
      )}
    </div>
  );
}

function Section({ title, icon, children, aside }: { title: string; icon?: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="border-b border-border px-5 py-4 last:border-b-0">
      <header className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[12.5px] font-semibold">
          {icon}
          {title}
        </h3>
        {aside}
      </header>
      {children}
    </section>
  );
}

const HIDDEN_FLAT = new Set(["erkl_sorgfalt", "erkl_richtig", "erkl_datum", "erkl_groesse", "erkl_einreicher"]);

function shouldShow(f: FormField, data: FormState["data"], row?: Record<string, FieldValue>) {
  if (HIDDEN_FLAT.has(f.key)) return false;
  if (row) {
    if (f.key === "oberster_rechtstraeger" && row.art?.value !== "indirekt") return false;
    if ((f.key === "ausweis_nummer" || f.key === "ausweis_art") && isEmpty(row[f.key]) && String(row.wohnsitzland?.value ?? "") === "Österreich") return false;
    if (f.key === "treuhand" && !row.treuhand?.value) return false;
    return true;
  }
  const art = (data.meldungsart as FieldValue | undefined)?.value;
  if ((f.key === "aenderung_stichtag" || f.key === "aenderung_beschreibung") && art !== "Änderungsmeldung") return false;
  return true;
}

export function FormView({
  form,
  setForm,
  reading,
  validation,
}: {
  form: FormState;
  setForm: (f: FormState) => void;
  reading: boolean;
  validation: Validation;
}) {
  const schema = getForm(form.formId)!;
  const reduce = useReducedMotion();
  const missingSet = useMemo(() => new Set(validation.missing.map((m) => m.path).concat(validation.errors.map((e) => e.path ?? ""))), [validation]);
  const changed = useMemo(() => new Set(form.changed), [form.changed]);
  const all = changed.has("*");
  const edit = (t: EditTarget, v: string | boolean) => {
    const { form: next } = applyUpdates(form, [{ field: t.field.key, value: v, source: "Ihre Eingabe", section: t.section, row: t.row }]);
    setForm(next);
  };

  const renderFlat = (s: FormSection) =>
    s.fields
      .filter((f) => shouldShow(f, form.data))
      .map((f) => (
        <FieldRow
          key={f.key}
          field={f}
          path={f.key}
          value={form.data[f.key] as FieldValue | undefined}
          missing={missingSet.has(f.key)}
          flash={!all && changed.has(f.key)}
          version={form.version}
          reading={reading}
          onEdit={(v) => edit({ field: f }, v)}
        />
      ));

  const renderRows = (s: FormSection) => {
    const rows = (form.data[s.id] as Record<string, FieldValue>[] | undefined) ?? [];
    return (
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {rows.map((r, i) => {
            const pct = r.anteil?.value;
            const isOwner = s.id === "eigentuemer";
            const rowMissing = s.fields.some((f) => missingSet.has(`${s.id}.${i}.${f.key}`));
            return (
              <motion.article
                key={`${s.id}-${i}`}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className={clsx("rounded-lg border bg-surface px-3 pt-2.5 pb-2", rowMissing && !reading ? "border-crit/35" : "border-border")}
              >
                <header className="mb-1.5 flex items-center gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-surface-2 text-muted" aria-hidden>
                    {isOwner ? <UserRound className="h-3.5 w-3.5" /> : <Building2 className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold">{rowName(r) || "Neuer Eintrag"}</p>
                    <p className="truncate text-[11.5px] text-muted">
                      {isOwner
                        ? r.art?.value === "indirekt"
                          ? `indirekt über ${r.oberster_rechtstraeger?.value ?? "obersten Rechtsträger"}`
                          : "direkt beteiligt"
                        : `${r.registernummer?.value ?? ""}${r.sitzland?.value ? ` · ${r.sitzland.value}` : ""}`}
                    </p>
                  </div>
                  <span className={clsx("tabular text-[18px] font-semibold tracking-tight", typeof pct === "number" ? "text-foreground" : "text-crit")}>
                    {typeof pct === "number" ? fmtPct(pct) : "? %"}
                  </span>
                </header>
                {s.fields
                  .filter((f) => shouldShow(f, form.data, r) && !(f.key === "vorname" || f.key === "nachname" || (f.key === "name" && !isOwner)))
                  .map((f) => {
                    const path = `${s.id}.${i}.${f.key}`;
                    return (
                      <FieldRow
                        key={f.key}
                        compact
                        field={f}
                        path={path}
                        value={r[f.key]}
                        missing={missingSet.has(path)}
                        flash={!all && changed.has(path)}
                        version={form.version}
                        reading={reading}
                        onEdit={(v) => edit({ field: f, section: s.id, row: i }, v)}
                      />
                    );
                  })}
              </motion.article>
            );
          })}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <>
      {schema.sections.map((s) => {
        if (s.id === "erklaerung") return null;
        if (s.id === "eigentuemer")
          return (
            <Section key={s.id} title={s.title} aside={<span className="text-[11.5px] text-muted">§ 2 WiEReG: mehr als 25 %</span>}>
              {validation.capital.segments.length > 0 && (
                <div className="mb-3 rounded-lg bg-surface-2/70 px-3 py-2.5">
                  <ShareBar segments={validation.capital.segments} total={validation.capital.total} />
                </div>
              )}
              {renderRows(s)}
            </Section>
          );
        if (s.repeatable) {
          const rows = (form.data[s.id] as unknown[] | undefined) ?? [];
          if (!rows.length) return null;
          return (
            <Section key={s.id} title={s.title}>
              {renderRows(s)}
            </Section>
          );
        }
        const items = renderFlat(s);
        if (!items.length) return null;
        return (
          <Section key={s.id} title={s.title}>
            {items}
          </Section>
        );
      })}
    </>
  );
}

export function completeness(form: FormState, v: Validation) {
  const schema = getForm(form.formId);
  if (!schema) return 0;
  let total = 0;
  for (const s of schema.sections) {
    if (s.id === "erklaerung") continue;
    const req = s.fields.filter((f) => f.required).length;
    total += s.repeatable ? req * Math.max(1, ((form.data[s.id] as unknown[]) ?? []).length) : req;
  }
  return total ? Math.max(0, Math.min(1, (total - v.missing.length) / total)) : 1;
}

export function FormHeader({ form, validation, dutyDeadline }: { form: FormState; validation: Validation; dutyDeadline?: string }) {
  const art = (form.data.meldungsart as FieldValue | undefined)?.value;
  const deadline = validation.deadline?.date ?? dutyDeadline;
  const days = deadline ? daysBetween(todayISO(), deadline) : undefined;
  const pct = completeness(form, validation);
  const title = form.formId === "wiereg-meldung" ? "Meldung wirtschaftliche Eigentümer" : (getForm(form.formId)?.title ?? form.title);
  return (
    <div className="border-b border-border px-5 pt-4 pb-3.5">
      <h2 className="text-[16px] leading-tight font-semibold tracking-tight">{title}</h2>
      <p className="mt-1 text-[12px] text-muted">An: {form.authority}</p>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {typeof art === "string" && art && (
          <span className="inline-flex h-6 items-center rounded-md bg-surface-2 px-2 text-[11.5px] font-medium">{art}</span>
        )}
        {deadline && (
          <span
            className={clsx(
              "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11.5px] font-medium tabular",
              days !== undefined && days <= 7 ? "bg-crit-soft text-crit" : "bg-surface-2 text-foreground",
            )}
          >
            <CalendarClock className="h-3 w-3" aria-hidden />
            Frist {fmtDate(deadline)}
            {days !== undefined && ` · ${relativeDays(days)}`}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
          <motion.div
            className={clsx("h-full rounded-full", pct >= 1 ? "bg-ok" : "bg-foreground/70")}
            animate={{ width: `${Math.round(pct * 100)}%` }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>
        <span className="text-[11.5px] text-muted tabular">{Math.round(pct * 100)} % vollständig</span>
      </div>
    </div>
  );
}

export function ValidationFooter({
  validation,
  reading,
  onSend,
  onJump,
}: {
  validation: Validation;
  reading: boolean;
  onSend: () => void;
  onJump: (path: string) => void;
}) {
  const errs = validation.errors;
  const warns = validation.warnings;
  return (
    <div className="shrink-0 border-t border-border bg-surface px-5 pt-3 pb-4">
      <div className="mb-3 min-h-[40px] text-[12px]" aria-live="polite">
        {reading ? (
          <p className="flex items-center gap-2 text-ai">
            <span className="ai-shimmer h-2 w-16 rounded" aria-hidden /> Agent liest das Dokument und ergänzt fehlende Angaben …
          </p>
        ) : errs.length ? (
          <div>
            <p className="flex items-center gap-1.5 font-medium text-crit">
              <CircleAlert className="h-3.5 w-3.5" aria-hidden />
              {errs.length === 1 ? "1 Angabe fehlt noch" : `${errs.length} Angaben fehlen noch`}
            </p>
            <p className="mt-1 line-clamp-2 text-muted">
              {errs.slice(0, 4).map((e, i) => (
                <span key={e.message}>
                  {i > 0 && " · "}
                  <button type="button" className="underline decoration-muted/30 underline-offset-2 hover:text-foreground" onClick={() => e.path && onJump(e.path)}>
                    {e.message.replace(/ fehlt$/, "")}
                  </button>
                </span>
              ))}
              {errs.length > 4 && ` · +${errs.length - 4} weitere`}
            </p>
          </div>
        ) : (
          <div>
            <p className="flex items-center gap-1.5 font-medium text-ok">
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden /> Vollständig und plausibel – bereit zur Einreichung
            </p>
            {warns[0] && (
              <p className="mt-1 flex items-start gap-1.5 text-muted">
                <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden /> <span className="line-clamp-2">{warns[0].message}</span>
              </p>
            )}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onSend}
        disabled={!validation.valid || reading}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand text-[14px] font-semibold text-white shadow-[0_1px_0_rgba(0,0,0,0.08)] transition-colors hover:bg-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted disabled:shadow-none"
      >
        <Send className="h-4 w-4" aria-hidden /> An Behörde senden
      </button>
      <p className="mt-2 text-center text-[11px] text-muted">Wird erst nach Ihrer Bestätigung übermittelt.</p>
    </div>
  );
}

export function FormEmpty({ onPrepare, busy }: { onPrepare: () => void; busy: boolean }) {
  return (
    <div className="flex h-full flex-col justify-center px-8 py-10">
      <div className="mx-auto w-full max-w-[320px]">
        <div className="space-y-2" aria-hidden>
          {[0.9, 0.6, 0.75].map((w, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-dashed border-border px-3 py-2.5">
              <span className="h-6 w-6 rounded-md bg-surface-2" />
              <span className="h-2 rounded bg-surface-2" style={{ width: `${w * 70}%` }} />
            </div>
          ))}
        </div>
        <h3 className="mt-6 text-[15px] font-semibold">Noch keine Meldung in Vorbereitung</h3>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          Sobald der Agent eine Meldung vorbereitet, erscheint sie hier – vorbefüllt aus den Registern, mit Herkunft für jeden Wert.
        </p>
        <button
          type="button"
          onClick={onPrepare}
          disabled={busy}
          className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[12.5px] font-medium transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-state disabled:opacity-50"
        >
          <AlertCircle className="h-3.5 w-3.5 text-crit" aria-hidden />
          WiEReG-Meldung vorbereiten
        </button>
      </div>
    </div>
  );
}

export { validateForm };
