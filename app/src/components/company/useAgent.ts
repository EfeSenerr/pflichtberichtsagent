"use client";
import { useCallback, useRef, useState } from "react";
import type { AgentEvent, ChatMessage, DutyItem, FormState, UploadedDoc } from "@/lib/agent/types";

const uid = () => Math.random().toString(36).slice(2, 10);

export type AgentState = ReturnType<typeof useAgent>;

export function useAgent(companyId: string, initialMock: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [duties, setDuties] = useState<DutyItem[] | null>(null);
  const [form, setFormState] = useState<FormState | null>(null);
  const [docs, setDocs] = useState<UploadedDoc[]>([]);
  const [busy, setBusy] = useState(false);
  const [activeTool, setActiveTool] = useState<{ name: string; label: string } | null>(null);
  const [mock, setMock] = useState(initialMock);
  const [fallback, setFallback] = useState<string | null>(null);
  const formRef = useRef<FormState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const setForm = useCallback((f: FormState | null) => {
    formRef.current = f;
    setFormState(f);
  }, []);

  const patchLast = (fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((ms) => (ms.length ? [...ms.slice(0, -1), fn(ms[ms.length - 1])] : ms));

  const send = useCallback(
    async (text: string, attachments?: { id: string; filename: string }[]) => {
      const content = text.trim();
      if (!content || abortRef.current) return;
      const user: ChatMessage = { id: uid(), role: "user", content, attachments };
      const assistant: ChatMessage = { id: uid(), role: "assistant", content: "", steps: [], citations: [] };
      const history = [...messages, user];
      setMessages([...history, assistant]);
      setBusy(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await fetch(`/api/chat${mock ? "?mock=1" : ""}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            companyId,
            messages: history.filter((m) => m.content).map((m) => ({ role: m.role, content: m.content })),
            form: formRef.current,
            docs: [
              ...docs.filter((d) => d.status === "bereit").map((d) => ({ id: d.id, filename: d.filename })),
              ...(attachments ?? []).filter((a) => !docs.some((d) => d.id === a.id)),
            ],
            mock,
          }),
        });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = "";
        const handle = (e: AgentEvent) => {
          switch (e.type) {
            case "text":
              patchLast((m) => ({ ...m, content: m.content + e.delta }));
              break;
            case "tool_start":
              setActiveTool({ name: e.name, label: e.label });
              patchLast((m) => ({ ...m, steps: [...(m.steps ?? []), { id: e.id, name: e.name, label: e.label, done: false }] }));
              break;
            case "tool_end":
              setActiveTool(null);
              patchLast((m) => ({ ...m, steps: (m.steps ?? []).map((s) => (s.id === e.id ? { ...s, done: true, summary: e.summary } : s)) }));
              break;
            case "form":
              setForm(e.form);
              break;
            case "duties":
              if (e.companyId === companyId) setDuties(e.duties);
              break;
            case "citations":
              patchLast((m) => ({ ...m, citations: [...(m.citations ?? []), ...e.citations] }));
              break;
            case "mode":
              patchLast((m) => ({ ...m, mock: e.mock }));
              if (e.mock && !mock) setFallback(e.reason ?? "Demo-Antwort");
              break;
            case "error":
              patchLast((m) => ({ ...m, error: e.message }));
              break;
          }
        };
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i: number;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (line) handle(JSON.parse(line) as AgentEvent);
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError")
          patchLast((m) => ({ ...m, error: "Der Agent ist gerade nicht erreichbar. Bitte versuchen Sie es erneut oder aktivieren Sie den Demo-Modus." }));
      } finally {
        abortRef.current = null;
        setActiveTool(null);
        setBusy(false);
        patchLast((m) => ({ ...m, steps: (m.steps ?? []).map((s) => ({ ...s, done: true })) }));
      }
    },
    [messages, companyId, docs, mock, setForm],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  const upload = useCallback(
    async (file: File): Promise<UploadedDoc | null> => {
      const temp: UploadedDoc = { id: `tmp-${uid()}`, filename: file.name, size: file.size, status: "lädt" };
      setDocs((d) => [...d, temp]);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/prefill${mock ? "?mock=1" : ""}`, { method: "POST", body: fd });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Upload fehlgeschlagen");
        const doc: UploadedDoc = { id: json.id, filename: json.filename, size: json.size, status: "bereit" };
        setDocs((d) => d.map((x) => (x.id === temp.id ? doc : x)));
        return doc;
      } catch (e) {
        setDocs((d) => d.map((x) => (x.id === temp.id ? { ...x, status: "fehler" } : x)));
        throw e;
      }
    },
    [mock],
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setDuties(null);
    setForm(null);
    setDocs([]);
    setFallback(null);
  }, [setForm]);

  const addNote = useCallback((content: string) => setMessages((ms) => [...ms, { id: uid(), role: "assistant", content }]), []);

  return { messages, duties, form, setForm, docs, busy, activeTool, mock, setMock, fallback, send, stop, upload, reset, addNote };
}
