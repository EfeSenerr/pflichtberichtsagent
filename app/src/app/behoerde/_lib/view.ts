// View-Modelle für das Behördenportal (server- und clientseitig nutzbar, keine Server-Imports).
import type { AiReview, Decision, Submission, SubmissionStatus } from "@/lib/types";
import { getCompany } from "@/data/companies";
import { getDuty } from "@/data/duties";

export type QueueItem = {
  id: string;
  companyId: string;
  companyName: string;
  fn: string;
  dutyId: string;
  dutyTitle: string;
  dutyShort: string;
  authority: string;
  meldungsart: string | null;
  status: SubmissionStatus;
  submittedAt: string;
  review?: Pick<AiReview, "verdict" | "riskScore" | "model" | "at"> & { counts: Record<"kritisch" | "warnung" | "info", number> };
  reviewRunning: boolean;
  decision?: Decision;
};

export function toQueueItem(s: Submission, running = false): QueueItem {
  const company = getCompany(s.companyId);
  const duty = getDuty(s.dutyId);
  const val = (k: string) => {
    const v = s.data[k];
    return v && !Array.isArray(v) ? v.value : null;
  };
  const counts = { kritisch: 0, warnung: 0, info: 0 };
  for (const f of s.review?.findings ?? []) counts[f.severity]++;
  return {
    id: s.id,
    companyId: s.companyId,
    companyName: company?.name ?? String(val("rt_name") ?? val("firma") ?? s.companyId),
    fn: company?.firmenbuchNr ?? String(val("rt_stammzahl") ?? val("fn") ?? ""),
    dutyId: s.dutyId,
    dutyTitle: duty?.title ?? s.dutyId,
    dutyShort: duty?.shortTitle ?? s.dutyId,
    authority: duty?.authority ?? "",
    meldungsart: (val("meldungsart") as string | null) ?? (s.formId === "jahresabschluss-offenlegung" ? "Offenlegung" : null),
    status: s.status,
    submittedAt: s.submittedAt,
    review: s.review ? { verdict: s.review.verdict, riskScore: s.review.riskScore, model: s.review.model, at: s.review.at, counts } : undefined,
    reviewRunning: running || (!s.review && (s.status === "eingereicht" || s.status === "in_pruefung")),
    decision: s.decision,
  };
}

export const OFFICER = {
  name: "Mag. Lukas Berger",
  unit: "BMF – Register der wirtschaftlichen Eigentümer",
  initials: "LB",
};

export const STATUS_LABEL: Record<SubmissionStatus, string> = {
  eingereicht: "Eingereicht",
  in_pruefung: "In Prüfung",
  rueckfrage: "Rückfrage",
  genehmigt: "Genehmigt",
  abgelehnt: "Abgelehnt",
};

export const isOpen = (s: SubmissionStatus) => s === "eingereicht" || s === "in_pruefung";
export const isDone = (s: SubmissionStatus) => s === "genehmigt" || s === "abgelehnt";
