import type { NextRequest } from "next/server";
import { getCompany } from "@/data/companies";
import { runAgent } from "@/lib/agent/run";
import type { AgentEvent, ChatRequest } from "@/lib/agent/types";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return Response.json({ error: "Ungültige Anfrage" }, { status: 400 });
  }
  if (!getCompany(body.companyId) || !Array.isArray(body.messages) || !body.messages.length)
    return Response.json({ error: "companyId und messages erforderlich" }, { status: 400 });
  if (request.nextUrl.searchParams.get("mock") === "1") body.mock = true;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const emit = (e: AgentEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          closed = true;
        }
      };
      try {
        await runAgent(body, emit, request.signal);
      } catch (e) {
        emit({ type: "error", message: (e as Error).message });
        emit({ type: "done" });
      } finally {
        closed = true;
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}
