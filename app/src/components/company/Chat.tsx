"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowUp, ArrowUpRight, Check, FileText, Loader2, Paperclip, Square, TriangleAlert, Upload } from "lucide-react";
import clsx from "clsx";
import type { ChatMessage, Citation, ToolStep } from "@/lib/agent/types";
import { Markdown, extractCitations } from "./Markdown";

export const STARTERS = [
  "Was muss ich dem Staat melden?",
  "Was ist diesen Monat fällig?",
  "Bereite die Meldung der wirtschaftlichen Eigentümer vor",
  "Betrifft uns das Lieferkettengesetz?",
  "Wie viel Aufwand sparen wir?",
];

export const SAMPLE_PDF = { url: "/samples/Gesellschaftsvertrag_Alpenholz_Moebel_GmbH.pdf", filename: "Gesellschaftsvertrag_Alpenholz_Moebel_GmbH.pdf" };

const CARET =
  "[&>:last-child]:after:ml-0.5 [&>:last-child]:after:inline-block [&>:last-child]:after:h-[1em] [&>:last-child]:after:w-[2px] [&>:last-child]:after:translate-y-[2px] [&>:last-child]:after:animate-pulse [&>:last-child]:after:bg-ai [&>:last-child]:after:content-['']";

function Steps({ steps, live }: { steps: ToolStep[]; live: boolean }) {
  const reduce = useReducedMotion();
  if (!steps.length) return null;
  return (
    <ol className="mb-3 space-y-1" aria-label="Arbeitsschritte des Agenten">
      <AnimatePresence initial={false}>
        {steps.map((s) => (
          <motion.li
            key={s.id}
            initial={reduce ? false : { opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18 }}
            className="flex items-start gap-2 text-[12.5px] leading-5"
          >
            <span className="mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center">
              {s.done ? (
                <Check className="h-3.5 w-3.5 text-ok" aria-label="erledigt" />
              ) : (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-ai motion-reduce:animate-none" aria-label="läuft" />
              )}
            </span>
            <span className={clsx(s.done ? "text-muted" : live && "font-medium text-foreground")}>
              {s.label}
              {!s.done && "…"}
              {s.done && s.summary && <span className="text-muted/80"> – {s.summary}</span>}
            </span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}

function CitationChips({ citations }: { citations: Citation[] }) {
  if (!citations.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Rechtsquellen">
      {citations.map((c) => (
        <a
          key={c.url + c.label}
          href={c.url}
          target="_blank"
          rel="noreferrer"
          title={c.title ?? c.label}
          className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11.5px] font-medium text-state transition-colors hover:border-state/40 hover:bg-state-soft focus-visible:outline-2 focus-visible:outline-state"
        >
          <span className="text-[10px] font-semibold tracking-wide text-muted">{c.source}</span>
          {c.label}
          <ArrowUpRight className="h-3 w-3" aria-hidden />
        </a>
      ))}
    </div>
  );
}

function Message({ m, live }: { m: ChatMessage; live: boolean }) {
  const reduce = useReducedMotion();
  if (m.role === "user")
    return (
      <motion.div initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-end gap-1.5">
        {m.attachments?.map((a) => (
          <span key={a.id} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12px]">
            <FileText className="h-3.5 w-3.5 text-crit" aria-hidden /> {a.filename}
          </span>
        ))}
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-foreground px-3.5 py-2 text-[14px] leading-relaxed text-white">{m.content}</div>
      </motion.div>
    );
  const citations = extractCitations(m.content, m.citations ?? []);
  const thinking = live && !m.content && !(m.steps ?? []).some((s) => !s.done);
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand text-white" aria-hidden>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <rect x="2" y="2" width="12" height="3.5" rx="0.6" />
          <rect x="2" y="6.25" width="12" height="3.5" rx="0.6" opacity="0.35" />
          <rect x="2" y="10.5" width="12" height="3.5" rx="0.6" />
        </svg>
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <Steps steps={m.steps ?? []} live={live} />
        {thinking && (
          <div className="flex items-center gap-2 py-1 text-[12.5px] text-muted" role="status">
            <span className="ai-shimmer h-2.5 w-40 rounded" />
          </div>
        )}
        {m.content && (
          <div className={clsx("text-[14px] leading-relaxed text-foreground/90", live && CARET)}>
            <Markdown>{m.content}</Markdown>
          </div>
        )}
        {m.error && (
          <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-crit-soft px-3 py-2 text-[12.5px] text-crit" role="alert">
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {m.error}
          </p>
        )}
        {!live && <CitationChips citations={citations} />}
      </div>
    </div>
  );
}

export function Chat({
  messages,
  busy,
  greeting,
  persona,
  onSend,
  onStop,
  onFiles,
  onSample,
  uploading,
  showSample,
  modeBadge,
}: {
  messages: ChatMessage[];
  busy: boolean;
  greeting: string;
  persona: string;
  onSend: (text: string) => void;
  onStop: () => void;
  onFiles: (files: File[]) => void;
  onSample: () => void;
  uploading: boolean;
  showSample: boolean;
  modeBadge: React.ReactNode;
}) {
  const [input, setInput] = useState("");
  const [drag, setDrag] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true);
  const dragDepth = useRef(0);

  const last = messages.at(-1);
  const lastLen = (last?.content.length ?? 0) + (last?.steps?.length ?? 0) * 1000;
  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages.length, lastLen]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "0px";
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [input]);

  const submit = (text = input) => {
    if (!text.trim() || busy) return;
    stick.current = true;
    onSend(text);
    setInput("");
  };

  const empty = messages.length === 0;

  return (
    <section
      aria-label="Chat mit dem Pflichtberichtsagenten"
      className="relative flex min-h-0 flex-1 flex-col rounded-xl border border-border bg-surface"
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        dragDepth.current++;
        setDrag(true);
      }}
      onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (!dragDepth.current) setDrag(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepth.current = 0;
        setDrag(false);
        const files = Array.from(e.dataTransfer.files);
        if (files.length) onFiles(files);
      }}
    >
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
        <h2 className="truncate text-[13.5px] font-semibold">Pflichtberichtsagent</h2>
        {modeBadge}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="scroll-thin min-h-0 flex-1 overflow-y-auto"
        aria-live="polite"
        aria-busy={busy}
      >
        {empty ? (
          <div className="mx-auto flex h-full max-w-[560px] flex-col justify-center px-6 py-10">
            <h3 className="text-[26px] leading-tight font-semibold tracking-tight text-balance">{greeting}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted">
              Ich kenne Ihr Unternehmen aus den staatlichen Registern und den Pflichtenkatalog der Republik. Fragen Sie mich, was Sie melden müssen – ich bereite die
              Meldungen vor, Sie prüfen und senden ab.
            </p>
            <ul className="mt-6 grid gap-2 text-[13px] text-muted">
              {[
                ["Once-only", "Was der Staat schon weiß, müssen Sie nicht noch einmal eingeben."],
                ["Mit Rechtsgrundlage", "Jede Pflicht mit Paragraf und Link ins RIS."],
                ["Sie entscheiden", "Nichts wird ohne Ihre Bestätigung eingereicht."],
              ].map(([t, d]) => (
                <li key={t} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-ok" aria-hidden />
                  <span>
                    <span className="font-medium text-foreground">{t}.</span> {d}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="mx-auto max-w-[720px] space-y-6 px-6 py-6">
            {messages.map((m, i) => (
              <Message key={m.id} m={m} live={busy && i === messages.length - 1 && m.role === "assistant"} />
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 px-4 pt-2 pb-4">
        <div className="mx-auto max-w-[720px]">
          <div
            className={clsx(
              "mb-2 flex gap-1.5",
              empty ? "flex-wrap" : "overflow-x-auto [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_92%,transparent)] [&::-webkit-scrollbar]:hidden"
            )}
            role="group"
            aria-label="Vorschläge"
          >
            {STARTERS.filter((s) => empty || !messages.some((m) => m.role === "user" && m.content === s)).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => submit(s)}
                disabled={busy}
                className="h-7 shrink-0 whitespace-nowrap rounded-full border border-border bg-surface px-3 text-[12.5px] text-foreground/80 transition-colors hover:border-foreground/25 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-state disabled:opacity-45"
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="rounded-xl border border-border bg-background/60 transition-colors focus-within:border-foreground/30 focus-within:bg-surface"
          >
            <label htmlFor="chat-input" className="sr-only">
              Nachricht an den Agenten
            </label>
            <textarea
              id="chat-input"
              ref={taRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={`Fragen Sie den Agenten, ${persona} …`}
              className="block max-h-40 min-h-[44px] w-full resize-none bg-transparent px-3.5 pt-3 pb-1 text-[14px] leading-relaxed outline-none placeholder:text-muted/80"
            />
            <div className="flex items-center gap-1.5 px-2 pb-2">
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length) onFiles(files);
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy || uploading}
                aria-label="PDF hochladen"
                title="PDF hochladen (oder in den Chat ziehen)"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state disabled:opacity-45"
              >
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
              </button>
              {showSample && (
                <button
                  type="button"
                  onClick={onSample}
                  disabled={busy || uploading}
                  className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state disabled:opacity-45"
                >
                  <FileText className="h-3.5 w-3.5 text-crit/80" aria-hidden />
                  Beispiel: Gesellschaftsvertrag.pdf
                </button>
              )}
              <span className="ml-auto hidden text-[11px] text-muted/80 sm:inline">Enter senden · Umschalt+Enter neue Zeile</span>
              {busy ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Antwort stoppen"
                  className="grid h-8 w-8 place-items-center rounded-lg bg-foreground text-white transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                >
                  <Square className="h-3 w-3" fill="currentColor" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Senden"
                  className="grid h-8 w-8 place-items-center rounded-lg bg-foreground text-white transition-colors hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:bg-foreground/20"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <AnimatePresence>
        {drag && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-lg border-2 border-dashed border-state/50 bg-surface/92"
          >
            <div className="text-center">
              <Upload className="mx-auto h-6 w-6 text-state" aria-hidden />
              <p className="mt-2 text-[14px] font-medium">PDF hier ablegen</p>
              <p className="mt-0.5 text-[12.5px] text-muted">Der Agent liest Gesellschaftsvertrag, Firmenbuchauszug oder Abtretungsvertrag.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
