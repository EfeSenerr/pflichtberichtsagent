import type { NextRequest } from "next/server";
import { getCompany } from "@/data/companies";
import { getDuty } from "@/data/duties";
import { getForm } from "@/data/forms";
import { listSubmissions, nextSubmissionId, saveSubmission } from "@/lib/store";
import type { FormData, Submission } from "@/lib/types";


export async function GET(request: NextRequest) {
  const companyId = request.nextUrl.searchParams.get("companyId") ?? undefined;
  const items = await listSubmissions(companyId ? { companyId } : undefined);
  return Response.json(items, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  let body: { companyId?: string; dutyId?: string; formId?: string; data?: FormData; actor?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }
  const { companyId, dutyId, formId, data } = body;
  const company = companyId ? getCompany(companyId) : undefined;
  if (!company || !dutyId || !getDuty(dutyId) || !formId || !getForm(formId) || !data || typeof data !== "object")
    return Response.json({ error: "companyId, dutyId, formId und data erforderlich" }, { status: 400 });

  const actor = body.actor || company.managingDirectors[0]?.name || "Unternehmen";
  const now = new Date().toISOString();
  const sub: Submission = {
    id: await nextSubmissionId("WE"),
    companyId: company.id,
    dutyId,
    formId,
    data,
    status: "eingereicht",
    submittedAt: now,
    history: [{ at: now, status: "eingereicht", note: "Über den Pflichtberichtsagenten im USP eingereicht", actor }],
  };
  await saveSubmission(sub);

  // Hand over to the state-side review agent (implemented under /api/behoerde). Failures must not block the company.
  fetch(new URL(`/api/behoerde/review/${sub.id}`, request.url), { method: "POST" }).catch(() => {});

  return Response.json(sub, { status: 201 });
}
