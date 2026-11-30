import type { NextRequest } from "next/server";
import { getFacts, saveUpload } from "@/lib/agent/documents";
import { MOCK_MODE } from "@/lib/llm";


const MAX_BYTES = 15 * 1024 * 1024;

/** Upload a PDF (multipart field "file"). Extraction starts immediately in the background so the next chat turn is fast. */
export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Erwarte multipart/form-data mit Feld 'file'" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Keine Datei übermittelt" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "Datei ist größer als 15 MB" }, { status: 413 });
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.subarray(0, 5).toString() !== "%PDF-") return Response.json({ error: "Nur PDF-Dateien werden unterstützt" }, { status: 415 });

  const meta = await saveUpload(buf, file.name || "Dokument.pdf");
  const mock = MOCK_MODE || request.nextUrl.searchParams.get("mock") === "1";
  if (!mock) getFacts(meta.id).catch((e) => console.error("[prefill] extraction failed", e));
  return Response.json(meta);
}
