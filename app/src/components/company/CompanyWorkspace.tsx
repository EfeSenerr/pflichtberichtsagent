"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { Inbox, PlayCircle, Radio, RotateCcw, ScrollText } from "lucide-react";
import type { Submission } from "@/lib/types";
import { COMPANIES, getCompany } from "@/data/companies";
import type { DutyItem } from "@/lib/agent/types";
import { validateForm } from "@/lib/agent/form";
import { useAgent } from "./useAgent";
import { CompanyCard, DutyList } from "./CompanyPanel";
import { Chat, SAMPLE_PDF } from "./Chat";
import { FormEmpty, FormHeader, FormView, ValidationFooter } from "./FormPanel";
import { ConfirmModal, Receipt, SubmissionsList } from "./Submissions";

const PERSONA: Record<string, { name: string; salutation: string; role: string }> = {
  alpenholz: { name: "Maria Steiner", salutation: "Frau Steiner", role: "Geschäftsführerin" },
};

function personaFor(companyId: string) {
  if (PERSONA[companyId]) return PERSONA[companyId];
  const c = getCompany(companyId);
  const name = c?.managingDirectors[0]?.name ?? "Geschäftsführung";
  return { name, salutation: name, role: "Geschäftsführung" };
}

const STATUS_FROM_SUB: Record<Submission["status"], DutyItem["status"]> = {
  eingereicht: "eingereicht",
  in_pruefung: "eingereicht",
  rueckfrage: "rückfrage",
  genehmigt: "erledigt",
  abgelehnt: "fällig",
};

export function CompanyWorkspace() {
  const params = useSearchParams();
  const router = useRouter();
  const companyId = COMPANIES.some((c) => c.id === params.get("firma")) ? params.get("firma")! : "alpenholz";
  const initialMock = params.get("mock") === "1";
  return <Workspace key={companyId} companyId={companyId} initialMock={initialMock} onCompany={(id) => router.replace(`/unternehmen?firma=${id}${initialMock ? "&mock=1" : ""}`)} />;
}

function Workspace({ companyId, initialMock, onCompany }: { companyId: string; initialMock: boolean; onCompany: (id: string) => void }) {
  const agent = useAgent(companyId, initialMock);
  const persona = personaFor(companyId);
  const [tab, setTab] = useState<"meldung" | "einreichungen">("meldung");
  const [subs, setSubs] = useState<Submission[]>([]);
  const [subsLoaded, setSubsLoaded] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [sessionStart] = useState(() => new Date().toISOString());

  // Live status polling (every 3 s).
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(`/api/submissions?companyId=${companyId}`, { cache: "no-store" });
        if (r.ok && alive) {
          setSubs(await r.json());
          setSubsLoaded(true);
        }
      } catch {
        /* keep last state */
      }
    };
    load();
    const t = setInterval(load, 3000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [companyId]);

  // Overlay live submission status onto the duty list (only submissions made in this session or within the cycle).
  const duties = useMemo(() => {
    if (!agent.duties) return null;
    return agent.duties.map((d) => {
      const s = subs
        .filter((x) => x.dutyId === d.id && x.submittedAt >= sessionStart)
        .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
      return s ? { ...d, status: STATUS_FROM_SUB[s.status] } : d;
    });
  }, [agent.duties, subs, sessionStart]);

  const form = agent.form;
  const validation = useMemo(() => (form ? validateForm(form) : null), [form]);
  const reading = agent.activeTool?.name === "read_document";
  const discovering = agent.busy && agent.activeTool?.name === "list_applicable_duties";
  const receipt = receiptId ? subs.find((s) => s.id === receiptId) : undefined;
  const openRueckfragen = subs.filter((s) => s.status === "rueckfrage").length;

  // Bring the form into view when the agent prepares it (state adjustment during render, no effect).
  const formKey = form ? `${form.formId}` : "";
  const [prevFormKey, setPrevFormKey] = useState(formKey);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey) {
      setTab("meldung");
      setReceiptId(null);
    }
  }

  const onFiles = useCallback(
    async (files: File[]) => {
      const file = files.find((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
      setUploadError(null);
      if (!file) return setUploadError("Bitte laden Sie ein PDF-Dokument hoch.");
      setUploading(true);
      try {
        const doc = await agent.upload(file);
        if (doc) await agent.send(`Ich habe „${doc.filename}“ hochgeladen. Bitte lies die Angaben aus und ergänze die Meldung.`, [{ id: doc.id, filename: doc.filename }]);
      } catch (e) {
        setUploadError((e as Error).message);
      } finally {
        setUploading(false);
      }
    },
    [agent],
  );

  const onSample = useCallback(async () => {
    setUploading(true);
    try {
      const blob = await (await fetch(SAMPLE_PDF.url)).blob();
      setUploading(false);
      await onFiles([new File([blob], SAMPLE_PDF.filename, { type: "application/pdf" })]);
    } catch {
      setUploading(false);
      setUploadError("Beispieldokument konnte nicht geladen werden.");
    }
  }, [onFiles]);

  const onSubmitted = (s: Submission) => {
    setConfirm(false);
    setSubs((xs) => [s, ...xs.filter((x) => x.id !== s.id)]);
    setReceiptId(s.id);
    agent.addNote(
      `Die Meldung wurde als **${s.id}** an die Behörde übermittelt. Ich verfolge den Bearbeitungsstand und sage Ihnen Bescheid, sobald es eine Entscheidung oder Rückfrage gibt.`,
    );
  };

  // Notify in chat when an officer decides on a submission from this session.
  const notified = useRef(new Set<string>());
  const { addNote, busy } = agent;
  useEffect(() => {
    if (busy) return; // don't interleave with a streaming answer; picked up on the next poll
    for (const s of subs) {
      if (s.submittedAt < sessionStart || !s.decision || notified.current.has(s.id + s.status)) continue;
      notified.current.add(s.id + s.status);
      if (s.status === "genehmigt") addNote(`**${s.id}** wurde genehmigt. Die Pflicht ist für diesen Zeitraum erledigt.`);
      if (s.status === "rueckfrage") addNote(`Die Behörde hat eine **Rückfrage** zu ${s.id}: „${s.decision.comment}“ – Sie können direkt hier antworten.`);
      if (s.status === "abgelehnt") addNote(`**${s.id}** wurde abgelehnt: „${s.decision.comment}“`);
    }
  }, [subs, addNote, busy, sessionStart]);

  const dutyDeadline = form ? agent.duties?.find((d) => d.id === form.dutyId)?.nextDeadline : undefined;
  const greeting = `Grüß Gott, ${persona.salutation}.`;

  const modeBadge = (
    <div className="flex items-center gap-2">
      {agent.fallback && !agent.mock && (
        <span className="text-[11px] text-warn" title={agent.fallback}>
          Fallback aktiv
        </span>
      )}
      <button
        type="button"
        onClick={() => agent.setMock(!agent.mock)}
        aria-pressed={agent.mock}
        title={agent.mock ? "Demo-Wiedergabe aktiv – klicken für Live-Modell" : "Live-Modell – klicken für Demo-Wiedergabe (offline)"}
        className={clsx(
          "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-state",
          agent.mock ? "bg-warn-soft text-warn" : "bg-surface-2 text-muted hover:text-foreground",
        )}
      >
        {agent.mock ? <PlayCircle className="h-3 w-3" aria-hidden /> : <Radio className="h-3 w-3 text-ok" aria-hidden />}
        {agent.mock ? "Demo-Wiedergabe" : "Live · gpt-6-luna"}
      </button>
      {agent.messages.length > 0 && (
        <button
          type="button"
          onClick={() => {
            agent.reset();
            setReceiptId(null);
          }}
          aria-label="Neues Gespräch"
          title="Neues Gespräch"
          className="grid h-6 w-6 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-state"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto grid h-[calc(100dvh-57px)] max-w-[1680px] grid-cols-[300px_minmax(0,1fr)_440px] 2xl:grid-cols-[330px_minmax(0,1fr)_520px] gap-4 px-6 py-4">
      {/* Left: company + duties */}
      <aside className="scroll-thin flex min-h-0 flex-col gap-4 overflow-y-auto pb-1" aria-label="Unternehmen und Pflichten">
        <CompanyCard companyId={companyId} onChange={onCompany} />
        <DutyList
          duties={duties}
          loading={discovering || (agent.busy && !agent.duties && agent.messages.length <= 2)}
          disabled={agent.busy}
          onDiscover={() => agent.send("Was muss ich dem Staat melden?")}
          onPrepare={(d) => agent.send(d.id === "wiereg-meldung" ? "Bereite die Meldung der wirtschaftlichen Eigentümer vor" : `Bereite die ${d.shortTitle} vor`)}
        />
      </aside>

      {/* Center: chat */}
      <div className="flex min-h-0 flex-col">
        <Chat
          messages={agent.messages}
          busy={agent.busy}
          greeting={greeting}
          persona={persona.salutation}
          onSend={(t) => agent.send(t)}
          onStop={agent.stop}
          onFiles={onFiles}
          onSample={onSample}
          uploading={uploading}
          showSample={companyId === "alpenholz"}
          modeBadge={modeBadge}
        />
        <AnimatePresence>
          {uploadError && (
            <motion.p
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              role="alert"
              className="mt-2 rounded-lg bg-crit-soft px-3 py-2 text-[12.5px] text-crit"
              onAnimationComplete={() => setTimeout(() => setUploadError(null), 5000)}
            >
              {uploadError}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Right: form / submissions */}
      <section className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-surface" aria-label="Meldung und Einreichungen">
        <div role="tablist" aria-label="Ansicht" className="flex h-12 shrink-0 items-end gap-5 border-b border-border px-5">
          {(
            [
              ["meldung", "Meldung", ScrollText, null],
              ["einreichungen", "Meine Einreichungen", Inbox, openRueckfragen || null],
            ] as const
          ).map(([id, label, Icon, badge]) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={clsx(
                "relative flex h-full items-center gap-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:text-foreground",
                tab === id ? "text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {label}
              {badge ? <span className="grid h-4 min-w-4 place-items-center rounded-full bg-warn px-1 text-[10px] font-semibold text-white tabular">{badge}</span> : null}
              {tab === id && <motion.span layoutId="tab-underline" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground" />}
            </button>
          ))}
        </div>

        {tab === "einreichungen" ? (
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            <SubmissionsList
              items={subs}
              loaded={subsLoaded}
              onReply={(s) => agent.send(`Die Behörde hat zu ${s.id} eine Rückfrage gestellt: „${s.decision?.comment ?? ""}“. Was muss ich tun?`)}
            />
          </div>
        ) : receipt ? (
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
            <Receipt
              s={receipt}
              onShowAll={() => setTab("einreichungen")}
              onNew={() => {
                setReceiptId(null);
                agent.setForm(null);
              }}
              onReply={(s) => agent.send(`Die Behörde hat zu ${s.id} eine Rückfrage gestellt: „${s.decision?.comment ?? ""}“. Was muss ich tun?`)}
            />
          </div>
        ) : form && validation ? (
          <>
            <FormHeader form={form} validation={validation} dutyDeadline={dutyDeadline} />
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto" id="form-scroll">
              <FormView form={form} setForm={agent.setForm} reading={reading} validation={validation} />
            </div>
            <ValidationFooter
              validation={validation}
              reading={reading}
              onSend={() => setConfirm(true)}
              onJump={(path) => {
                const el = document.querySelector<HTMLElement>(`#form-scroll [data-path="${CSS.escape(path)}"]`);
                el?.scrollIntoView({ behavior: "smooth", block: "center" });
                el?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
              }}
            />
          </>
        ) : agent.busy && agent.activeTool?.name === "prepare_form" ? (
          <div className="space-y-4 p-5" aria-label="Meldung wird vorbereitet">
            <div className="ai-shimmer h-5 w-2/3 rounded" />
            <div className="ai-shimmer h-3 w-1/2 rounded" />
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2 rounded-lg border border-border p-3">
                <div className="ai-shimmer h-3 w-1/3 rounded" />
                <div className="ai-shimmer h-3 w-3/4 rounded" />
                <div className="ai-shimmer h-3 w-2/3 rounded" />
              </div>
            ))}
          </div>
        ) : (
          <FormEmpty busy={agent.busy} onPrepare={() => agent.send("Bereite die Meldung der wirtschaftlichen Eigentümer vor")} />
        )}
      </section>

      {form && <ConfirmModal form={form} open={confirm} onClose={() => setConfirm(false)} onSubmitted={onSubmitted} actor={persona.name} />}
    </div>
  );
}
