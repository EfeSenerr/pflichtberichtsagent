// Pure form operations (apply agent/user updates, deterministic validation). Used by the agent tools and the UI.
import type { FieldValue, FormData, FormField, FormSchema } from "@/lib/types";
import { getForm, missingFields } from "@/data/forms";
import type { FormState } from "./types";
import { daysBetween, fmtDate, todayISO } from "./format";

export type FieldUpdate = {
  field: string;
  value: string | number | boolean | null;
  source?: string;
  /** Repeatable section id, e.g. "eigentuemer" (optional – inferred from the field key). */
  section?: string;
  /** Row selector for repeatable sections: person or entity name, e.g. "Thomas Steiner", or a 0-based index. */
  row?: string | number;
};

export const SOURCE_CONFIDENCE: Record<string, number> = { "Gesellschaftsvertrag.pdf": 0.9, "Ihre Eingabe": 1, "KI-Vorschlag": 0.6 };

const norm = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(dr|mag|ing|di)\.?\s+/g, "").replace(/\s+/g, " ").trim();

export const rowName = (row: Record<string, FieldValue>) =>
  row.name ? String(row.name.value ?? "") : `${row.vorname?.value ?? ""} ${row.nachname?.value ?? ""}`.trim();

function toISODate(v: string): string {
  const m = v.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return v.trim().slice(0, 10);
}

function coerce(field: FormField, value: FieldUpdate["value"]): FieldValue["value"] {
  if (value === null || value === undefined) return null;
  switch (field.type) {
    case "number":
    case "percent": {
      const n = typeof value === "number" ? value : Number(String(value).replace(/[%\s]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", "."));
      return Number.isFinite(n) ? n : null;
    }
    case "checkbox":
      return typeof value === "boolean" ? value : /^(true|ja|1|yes)$/i.test(String(value));
    case "date":
      return toISODate(String(value));
    case "select": {
      const s = String(value);
      return field.options?.find((o) => norm(o) === norm(s)) ?? field.options?.find((o) => norm(o).startsWith(norm(s))) ?? s;
    }
    default:
      return String(value);
  }
}

function locate(schema: FormSchema, u: FieldUpdate) {
  if (u.section) {
    const s = schema.sections.find((x) => x.id === u.section);
    const f = s?.fields.find((x) => x.key === u.field);
    if (s && f) return { section: s, field: f };
  }
  // Flat fields first, then repeatable sections.
  for (const s of schema.sections.filter((x) => !x.repeatable)) {
    const f = s.fields.find((x) => x.key === u.field);
    if (f) return { section: s, field: f };
  }
  const prefer = u.row !== undefined ? ["eigentuemer", "oberste_rechtstraeger"] : [];
  for (const id of prefer) {
    const s = schema.sections.find((x) => x.id === id);
    const f = s?.fields.find((x) => x.key === u.field);
    if (s && f) return { section: s, field: f };
  }
  return undefined;
}

export function applyUpdates(form: FormState, updates: FieldUpdate[]): { form: FormState; applied: string[]; rejected: string[] } {
  const schema = getForm(form.formId);
  if (!schema) return { form, applied: [], rejected: updates.map((u) => u.field) };
  const data: FormData = structuredClone(form.data);
  const applied: string[] = [];
  const rejected: string[] = [];
  for (const u of updates) {
    const loc = locate(schema, u);
    if (!loc) {
      rejected.push(`${u.field}: unbekanntes Feld`);
      continue;
    }
    const source = u.source || "KI-Vorschlag";
    const fv: FieldValue = { value: coerce(loc.field, u.value), source, confidence: SOURCE_CONFIDENCE[source] ?? 0.8 };
    if (!loc.section.repeatable) {
      data[loc.field.key] = fv;
      applied.push(loc.field.key);
      continue;
    }
    const rows = ((data[loc.section.id] as Record<string, FieldValue>[] | undefined) ?? []).slice();
    let idx = -1;
    if (typeof u.row === "number") idx = u.row;
    else if (typeof u.row === "string" && /^\d+$/.test(u.row)) idx = Number(u.row);
    else if (u.row) {
      const want = norm(String(u.row));
      idx = rows.findIndex((r) => norm(rowName(r)) === want);
      if (idx < 0) idx = rows.findIndex((r) => norm(rowName(r)).includes(want) || (want.includes(norm(rowName(r))) && rowName(r).length > 3));
      if (idx < 0) {
        // New entry (e.g. additional beneficial owner found in a document).
        const parts = String(u.row).trim().split(/\s+/);
        const fresh: Record<string, FieldValue> =
          loc.section.id === "eigentuemer"
            ? { vorname: { value: parts.slice(0, -1).join(" "), source, confidence: fv.confidence }, nachname: { value: parts.at(-1) ?? "", source, confidence: fv.confidence } }
            : { name: { value: String(u.row), source, confidence: fv.confidence } };
        rows.push(fresh);
        idx = rows.length - 1;
      }
    }
    if (idx < 0 || idx >= rows.length) {
      rejected.push(`${u.field}: Eintrag "${u.row ?? "?"}" nicht gefunden`);
      continue;
    }
    rows[idx] = { ...rows[idx], [loc.field.key]: fv };
    data[loc.section.id] = rows;
    applied.push(`${loc.section.id}.${idx}.${loc.field.key}`);
  }
  return { form: { ...form, data, changed: applied, version: form.version + 1 }, applied, rejected };
}

export type Issue = { path?: string; message: string };
export type CapitalSegment = { label: string; pct: number; kind: "direkt" | "rechtsträger" };
export type Validation = {
  valid: boolean;
  errors: Issue[];
  warnings: Issue[];
  missing: { path: string; label: string; owner?: string }[];
  capital: { segments: CapitalSegment[]; total: number; unknown: number };
  deadline?: { date: string; daysLeft: number };
};

const isEmpty = (v?: FieldValue) => !v || v.value === null || v.value === "";
const flat = (d: FormData, k: string) => d[k] as FieldValue | undefined;
const rowsOf = (d: FormData, k: string) => (d[k] as Record<string, FieldValue>[] | undefined) ?? [];

export function validateForm(form: FormState, today = todayISO()): Validation {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const d = form.data;
  const missing = missingFields(form.formId, d)
    // The declaration (erkl_*) is given by the human in the confirmation dialog, not by the agent.
    .filter((m) => !m.field.startsWith("erkl_"))
    .map((m) => {
    const owner = m.index !== undefined ? rowName(rowsOf(d, m.section)[m.index] ?? {}) : undefined;
    return { path: m.index !== undefined ? `${m.section}.${m.index}.${m.field}` : m.field, label: m.label, owner };
  });
  for (const m of missing) errors.push({ path: m.path, message: `${m.label}${m.owner ? ` (${m.owner})` : ""} fehlt` });

  if (form.formId !== "wiereg-meldung") return { valid: errors.length === 0, errors, warnings, missing, capital: { segments: [], total: 0, unknown: 0 } };

  // Capital structure: direct natural-person owners + top-level legal entities (indirect owners are counted via their entity).
  const owners = rowsOf(d, "eigentuemer");
  const tops = rowsOf(d, "oberste_rechtstraeger");
  const segments: CapitalSegment[] = [];
  let unknown = 0;
  owners.forEach((o) => {
    if (o.art?.value !== "direkt") return;
    if (typeof o.anteil?.value === "number") segments.push({ label: rowName(o), pct: o.anteil.value, kind: "direkt" });
    else unknown++;
  });
  tops.forEach((t) => {
    if (typeof t.anteil?.value === "number") segments.push({ label: rowName(t), pct: t.anteil.value, kind: "rechtsträger" });
  });
  const total = Math.round(segments.reduce((a, s) => a + s.pct, 0) * 100) / 100;
  if (total > 100.5) errors.push({ path: "eigentuemer", message: `Anteile ergeben ${total} % – mehr als 100 %` });
  else if (!unknown && total < 99.5 && segments.length)
    warnings.push({ path: "eigentuemer", message: `${Math.round((100 - total) * 10) / 10} % des Kapitals werden von Gesellschaftern mit höchstens 25 % gehalten (nicht meldepflichtig).` });
  else if (unknown && total < 99.5)
    errors.push({ path: "eigentuemer", message: `Kapitalstruktur unvollständig: ${total} % zugeordnet, Anteil von ${unknown} Person(en) offen` });

  owners.forEach((o, i) => {
    const pct = o.anteil?.value;
    if (o.art?.value === "direkt" && typeof pct === "number" && pct <= 25)
      warnings.push({ path: `eigentuemer.${i}.anteil`, message: `${rowName(o)} hält nur ${pct} % – kein wirtschaftlicher Eigentümer nach § 2 WiEReG (> 25 %)` });
    for (const [k, v] of Object.entries(o)) {
      if (v?.source?.includes("Stand vor offenem Antrag") && !isEmpty(v))
        warnings.push({ path: `eigentuemer.${i}.${k}`, message: `${rowName(o)}: Wert stammt aus dem Firmenbuch vor der offenen Änderung – bitte mit Vertrag bestätigen` });
    }
  });

  const art = flat(d, "meldungsart")?.value;
  const stichtag = flat(d, "aenderung_stichtag")?.value;
  if (art === "Änderungsmeldung" && isEmpty(flat(d, "aenderung_stichtag")))
    errors.push({ path: "aenderung_stichtag", message: "Datum der Änderung fehlt (Änderungsmeldung)" });

  const email = flat(d, "melder_email")?.value;
  if (typeof email === "string" && email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
    errors.push({ path: "melder_email", message: "E-Mail-Adresse ist ungültig" });

  let deadline: Validation["deadline"];
  if (art === "Änderungsmeldung" && typeof stichtag === "string" && stichtag) {
    const due = new Date(`${stichtag}T00:00:00Z`);
    due.setUTCDate(due.getUTCDate() + 28);
    const date = due.toISOString().slice(0, 10);
    const daysLeft = daysBetween(today, date);
    deadline = { date, daysLeft };
    if (daysLeft < 0) warnings.push({ path: "aenderung_stichtag", message: `Meldefrist am ${fmtDate(date)} abgelaufen – bitte umgehend einreichen` });
  }

  const dedupe = (xs: Issue[]) => xs.filter((x, i) => xs.findIndex((y) => y.message === x.message) === i);
  return { valid: errors.length === 0, errors: dedupe(errors), warnings: dedupe(warnings), missing, capital: { segments, total, unknown }, deadline };
}

/** Compact text summary of the current form for the model context. */
export function describeForm(form: FormState): string {
  const schema = getForm(form.formId);
  if (!schema) return "";
  const lines: string[] = [`Formular "${schema.title}" (formId ${form.formId})`];
  for (const s of schema.sections) {
    if (s.repeatable) {
      rowsOf(form.data, s.id).forEach((r, i) => {
        const vals = s.fields
          .map((f) => `${f.key}=${isEmpty(r[f.key]) ? "∅" : JSON.stringify(r[f.key]!.value)}${r[f.key]?.source ? ` [${r[f.key]!.source}]` : ""}`)
          .join("; ");
        lines.push(`- ${s.id}[${i}] ${rowName(r)}: ${vals}`);
      });
    } else {
      const vals = s.fields
        .filter((f) => f.type !== "checkbox" || !isEmpty(flat(form.data, f.key)))
        .map((f) => `${f.key}=${isEmpty(flat(form.data, f.key)) ? "∅" : JSON.stringify(flat(form.data, f.key)!.value)}`)
        .join("; ");
      lines.push(`- ${s.id}: ${vals}`);
    }
  }
  return lines.join("\n");
}
