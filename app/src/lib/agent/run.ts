import "server-only";
import type { ResponseInputItem } from "openai/resources/responses/responses";
import { listSubmissions } from "@/lib/store";
import { llm, MODELS, MOCK_MODE } from "@/lib/llm";
import { runMock } from "./mock";
import { systemPrompt } from "./prompt";
import { runTool, toolLabel, TOOL_DEFS, type ToolContext } from "./tools";
import type { AgentEvent, ChatRequest } from "./types";

const MAX_ROUNDS = 8;

export async function runAgent(req: ChatRequest, emit: (e: AgentEvent) => void, signal?: AbortSignal) {
  const submissions = await listSubmissions({ companyId: req.companyId }).catch(() => []);
  const ctx: ToolContext = { companyId: req.companyId, form: req.form ?? null, docs: req.docs ?? [], submissions, mock: false, emit };

  if (req.mock || MOCK_MODE) {
    emit({ type: "mode", mock: true, reason: MOCK_MODE ? "DEMO_MOCK=1" : "Demo-Modus" });
    ctx.mock = true;
    await runMock(req, ctx, signal);
    emit({ type: "done" });
    return;
  }

  let textSent = false;
  const trackedEmit = (e: AgentEvent) => {
    if (e.type === "text" && e.delta) textSent = true;
    emit(e);
  };
  ctx.emit = trackedEmit;

  try {
    const input: ResponseInputItem[] = req.messages.slice(-16).map((m) => ({ role: m.role, content: m.content }) as ResponseInputItem);
    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (signal?.aborted) return;
      const stream = await llm().responses.create(
        {
          model: MODELS.fast,
          instructions: systemPrompt({ companyId: ctx.companyId, form: ctx.form, docs: ctx.docs }),
          input,
          tools: TOOL_DEFS,
          reasoning: { effort: "low" },
          stream: true,
        },
        { signal, timeout: 60_000 },
      );
      let output: ResponseInputItem[] = [];
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta") trackedEmit({ type: "text", delta: ev.delta });
        else if (ev.type === "response.completed") output = ev.response.output as unknown as ResponseInputItem[];
        else if (ev.type === "response.failed" || ev.type === "error") throw new Error("Modellantwort fehlgeschlagen");
      }
      const calls = output.filter((o): o is Extract<ResponseInputItem, { type: "function_call" }> => (o as { type?: string }).type === "function_call");
      input.push(...output);
      if (!calls.length) break;
      if (textSent) trackedEmit({ type: "text", delta: "\n\n" });
      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.arguments || "{}");
        } catch {
          /* tolerate malformed args */
        }
        const label = toolLabel(call.name, args, ctx);
        trackedEmit({ type: "tool_start", id: call.call_id, name: call.name, label });
        let result;
        try {
          result = await runTool(call.name, args, ctx);
        } catch (e) {
          result = { output: { error: (e as Error).message }, summary: "Fehler" };
        }
        trackedEmit({ type: "tool_end", id: call.call_id, name: call.name, label, summary: result.summary });
        input.push({ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result.output) });
      }
    }
    emit({ type: "done" });
  } catch (e) {
    if (signal?.aborted) return;
    console.error("[agent] LLM error", e);
    if (!textSent) {
      // Safety net for the live demo: replay the scripted answer with the same events.
      emit({ type: "mode", mock: true, reason: "Modell nicht erreichbar – Demo-Antwort" });
      ctx.mock = true;
      ctx.emit = emit;
      await runMock(req, ctx, signal);
      emit({ type: "done" });
    } else {
      emit({ type: "error", message: "Die Verbindung zum Modell wurde unterbrochen. Bitte erneut versuchen." });
      emit({ type: "done" });
    }
  }
}
