// Contracts between the chat route (server) and the company workspace (client). No server-only imports here.
import type { FormData } from "@/lib/types";

export type Citation = { label: string; title?: string; url: string; source: "RIS" | "EUR-Lex" };

export type DutyStatus = "fällig" | "offen" | "erledigt" | "eingereicht" | "rückfrage";

export type DutyItem = {
  id: string;
  title: string;
  shortTitle: string;
  category: string;
  authority: string;
  legalBasis: string;
  url?: string;
  applies: "ja" | "nein" | "prüfen";
  reason: string;
  frequency: string;
  deadlineRule: string;
  nextDeadline?: string; // ISO date
  nextDeadlineNote?: string;
  status: DutyStatus;
  filingsPerYear: number;
  estMinutes: number;
  costPerFilingEUR: number;
  annualCostEUR: number;
  formId?: string;
  assessedBy: "Regelwerk" | "Regelwerk + KI";
};

export type FormState = {
  formId: string;
  dutyId: string;
  companyId: string;
  title: string;
  authority: string;
  data: FormData;
  /** Paths changed by the last update, e.g. "melder_email" or "eigentuemer.2.anteil". */
  changed: string[];
  version: number;
};

export type UploadedDoc = { id: string; filename: string; size: number; status: "lädt" | "bereit" | "fehler" };

export type ToolStep = { id: string; name: string; label: string; done: boolean; summary?: string };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps?: ToolStep[];
  citations?: Citation[];
  attachments?: { id: string; filename: string }[];
  mock?: boolean;
  error?: string;
};

export type AgentEvent =
  | { type: "text"; delta: string }
  | { type: "tool_start"; id: string; name: string; label: string }
  | { type: "tool_end"; id: string; name: string; label: string; summary?: string }
  | { type: "form"; form: FormState }
  | { type: "duties"; companyId: string; duties: DutyItem[] }
  | { type: "citations"; citations: Citation[] }
  | { type: "mode"; mock: boolean; reason?: string }
  | { type: "error"; message: string }
  | { type: "done" };

export type ChatRequest = {
  companyId: string;
  messages: { role: "user" | "assistant"; content: string }[];
  form?: FormState | null;
  docs?: { id: string; filename: string }[];
  mock?: boolean;
};
