// Deterministic mapping of extracted document facts onto WiEReG form fields (proposals the agent applies).
import type { FieldValue } from "@/lib/types";
import type { DocFacts } from "./documents";
import type { FieldUpdate } from "./form";
import { rowName } from "./form";
import type { FormState } from "./types";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const fmt = (iso: string) => iso.split("-").reverse().join(".");

export function docSourceLabel(filename: string) {
  return /gesellschaftsvertrag/i.test(filename) ? "Gesellschaftsvertrag.pdf" : filename;
}

export function suggestUpdatesFromFacts(form: FormState, facts: DocFacts, source: string): FieldUpdate[] {
  if (form.formId !== "wiereg-meldung") return [];
  const out: FieldUpdate[] = [];
  const owners = (form.data.eigentuemer as Record<string, FieldValue>[] | undefined) ?? [];
  const tops = (form.data.oberste_rechtstraeger as Record<string, FieldValue>[] | undefined) ?? [];
  const empty = (v?: FieldValue) => !v || v.value === null || v.value === "";

  if (facts.date_of_change) out.push({ field: "aenderung_stichtag", value: facts.date_of_change, source });
  const changes = facts.shareholders_after
    .map((a) => {
      const b = facts.shareholders_before.find((x) => norm(x.name) === norm(a.name));
      return b && b.share_pct !== a.share_pct ? `${a.name} ${b.share_pct} % → ${a.share_pct} %` : !b ? `${a.name} neu mit ${a.share_pct} %` : "";
    })
    .filter(Boolean);
  if (changes.length)
    out.push({
      field: "aenderung_beschreibung",
      value: `Abtretung von Geschäftsanteilen${facts.date_of_change ? ` mit Notariatsakt vom ${fmt(facts.date_of_change)}` : ""}: ${changes.join("; ")}.`,
      source,
    });

  for (const sh of facts.shareholders_after) {
    if (sh.kind === "natürliche Person") {
      const row = owners.find((r) => norm(rowName(r)) === norm(sh.name));
      if (!row && sh.share_pct <= 25) continue;
      const r = sh.name;
      const push = (field: string, value: FieldUpdate["value"], onlyIfEmpty = false) => {
        if (value === null || value === undefined) return;
        if (row && onlyIfEmpty && !empty(row[field])) return;
        if (row && row[field]?.value === value && !String(row[field]?.source ?? "").includes("Stand vor")) return;
        out.push({ field, value, source, section: "eigentuemer", row: r });
      };
      push("anteil", sh.share_pct);
      if (!row) {
        push("art", "direkt");
        push("kontrollart", "Beteiligung (Kapital und Stimmrechte)");
      }
      push("geburtsdatum", sh.birth_date, true);
      push("geburtsort", sh.birth_place, true);
      push("staatsangehoerigkeit", sh.nationality, true);
      push("wohnsitzland", sh.residence_country, true);
      if (sh.residence_country && norm(sh.residence_country) !== "osterreich") {
        push("ausweis_art", sh.id_type, true);
        push("ausweis_nummer", sh.id_number, true);
      }
    } else {
      const top = tops.find((t) => norm(rowName(t)).includes(norm(sh.name)) || norm(sh.name).includes(norm(rowName(t))));
      if (top) out.push({ field: "anteil", value: sh.share_pct, source, section: "oberste_rechtstraeger", row: rowName(top) });
      owners.forEach((o) => {
        const via = String(o.oberster_rechtstraeger?.value ?? "");
        if (via && norm(via) === norm(sh.name) && o.art?.value === "indirekt")
          out.push({ field: "anteil", value: sh.share_pct, source, section: "eigentuemer", row: rowName(o) });
      });
    }
  }
  return out;
}
