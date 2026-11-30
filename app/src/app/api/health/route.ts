import { NextResponse } from "next/server";
import { DATA_BACKEND } from "@/lib/store";
import { SEARCH_BACKEND } from "@/lib/search";
import { MODELS, MOCK_MODE } from "@/lib/llm";

/** Liveness/readiness probe for Container Apps + shows which backends are active. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    data: DATA_BACKEND,
    search: SEARCH_BACKEND,
    models: MODELS,
    mock: MOCK_MODE,
    version: process.env.APP_VERSION ?? "dev",
  });
}
