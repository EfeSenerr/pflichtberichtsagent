"use client";
import ReactMarkdown, { type Components } from "react-markdown";
import { ArrowUpRight } from "lucide-react";
import type { Citation } from "@/lib/agent/types";

const isLaw = (href = "") => /ris\.bka\.gv\.at|eur-lex\.europa\.eu/.test(href);

const components: Components = {
  p: ({ children }) => <p className="my-2 first:mt-0 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="my-2 space-y-1.5 pl-1">{children}</ul>,
  ol: ({ children }) => <ol className="my-2 list-decimal space-y-1.5 pl-5 marker:text-muted marker:tabular-nums">{children}</ol>,
  li: ({ children }) => (
    <li className="relative pl-4 before:absolute before:left-0.5 before:top-[0.62em] before:h-1 before:w-1 before:rounded-full before:bg-muted/70 [ol>&]:pl-1 [ol>&]:before:hidden">
      {children}
    </li>
  ),
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em className="text-muted not-italic">{children}</em>,
  h1: ({ children }) => <p className="mt-3 mb-1 font-semibold">{children}</p>,
  h2: ({ children }) => <p className="mt-3 mb-1 font-semibold">{children}</p>,
  h3: ({ children }) => <p className="mt-3 mb-1 font-semibold">{children}</p>,
  code: ({ children }) => <code className="rounded bg-surface-2 px-1 py-0.5 font-mono text-[0.9em]">{children}</code>,
  table: ({ children }) => (
    <div className="scroll-thin my-2 overflow-x-auto">
      <table className="w-full text-left text-[13px] tabular">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border-b border-border py-1 pr-3 font-medium text-muted">{children}</th>,
  td: ({ children }) => <td className="border-b border-border/60 py-1 pr-3">{children}</td>,
  a: ({ href, children }) =>
    isLaw(href) ? (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-baseline gap-0.5 rounded-sm font-medium text-state underline decoration-state/30 underline-offset-2 transition-colors hover:decoration-state focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-state"
      >
        {children}
        <ArrowUpRight className="h-3 w-3 shrink-0 translate-y-px self-center" aria-hidden />
      </a>
    ) : (
      <a href={href} target="_blank" rel="noreferrer" className="text-state underline underline-offset-2">
        {children}
      </a>
    ),
};

export function Markdown({ children }: { children: string }) {
  return <ReactMarkdown components={components}>{children}</ReactMarkdown>;
}

/** Legal links contained in a message (RIS / EUR-Lex), deduplicated – merged with citations from search_law. */
export function extractCitations(text: string, extra: Citation[] = []): Citation[] {
  const out: Citation[] = [];
  const seen = new Set<string>();
  const add = (c: Citation) => {
    const key = c.url.replace(/[#?].*$/, "") + (c.url.match(/(Paragraf|Artikel)=\w+/)?.[0] ?? "");
    if (seen.has(key)) return;
    seen.add(key);
    out.push(c);
  };
  for (const m of text.matchAll(/\[([^\]]{1,120})\]\((https?:\/\/[^)\s]+)\)/g)) {
    if (isLaw(m[2])) add({ label: m[1].replace(/\*\*/g, ""), url: m[2], source: m[2].includes("eur-lex") ? "EUR-Lex" : "RIS" });
  }
  extra.forEach(add);
  return out;
}
