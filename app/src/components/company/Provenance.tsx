"use client";
import { FileText, Landmark, Sparkles, UserRound, History } from "lucide-react";
import clsx from "clsx";

export type ProvenanceKind = "register" | "stale" | "document" | "user" | "ai";

export function provenanceOf(source?: string): { kind: ProvenanceKind; label: string; title: string } | null {
  if (!source) return null;
  const s = source.trim();
  if (/ihre eingabe/i.test(s)) return { kind: "user", label: "Ihre Eingabe", title: "Von Ihnen eingegeben" };
  if (/ki-vorschlag/i.test(s)) return { kind: "ai", label: "KI-Vorschlag", title: "Vorschlag des Agenten – bitte prüfen" };
  if (/\.pdf$/i.test(s) || /vertrag/i.test(s)) return { kind: "document", label: s.replace(/\.pdf$/i, "").replace(/_.*/, ""), title: `Aus Dokument gelesen: ${s}` };
  if (/stand vor|bitte aktualisieren/i.test(s)) return { kind: "stale", label: s.split(" (")[0] + " · veraltet", title: s };
  const base = s.startsWith("Firmenbuch") ? "Firmenbuch" : s.startsWith("WiEReG") ? "WiEReG-Register" : s.startsWith("ZMR") ? "ZMR" : s.split(" (")[0];
  return { kind: "register", label: base, title: `Quelle: ${s}` };
}

const STYLES: Record<ProvenanceKind, string> = {
  register: "bg-state-soft text-state",
  stale: "bg-warn-soft text-warn",
  document: "bg-ok-soft text-ok",
  user: "bg-surface-2 text-foreground",
  ai: "bg-ai-soft text-ai",
};
const ICONS = { register: Landmark, stale: History, document: FileText, user: UserRound, ai: Sparkles } as const;

export function ProvenanceBadge({ source, className }: { source?: string; className?: string }) {
  const p = provenanceOf(source);
  if (!p) return null;
  const Icon = ICONS[p.kind];
  return (
    <span
      title={p.title}
      className={clsx("inline-flex h-5 max-w-full shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-medium leading-none whitespace-nowrap", STYLES[p.kind], className)}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      <span className="truncate">{p.label}</span>
    </span>
  );
}
