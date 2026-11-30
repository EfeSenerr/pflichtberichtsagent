import { after, NextResponse } from "next/server";
import { prefillFromRegisters } from "@/data/forms";
import { nextSubmissionId, saveSubmission } from "@/lib/store";
import { markReviewStarted, runReview } from "@/lib/review";
import type { FieldValue, FormData, Submission } from "@/lib/types";

const doc = (value: FieldValue["value"], source = "Abtretungsvertrag (Notariatsakt 30.10.2026)", confidence = 0.95): FieldValue => ({ value, source, confidence });
const inp = (value: FieldValue["value"]): FieldValue => ({ value, source: "Eingabe", confidence: 1 });

/**
 * Demo-Helfer (Fallback, falls die Unternehmensseite nicht verfügbar ist): erzeugt die Änderungsmeldung der
 * Alpenholz Möbel GmbH so, wie sie der Pflichtberichtsagent aus Registern + Abtretungsvertrag befüllt, und startet die KI-Vorprüfung.
 */
export async function POST() {
  const base = prefillFromRegisters("wiereg-meldung", "alpenholz");
  const owners = (base.eigentuemer as Record<string, FieldValue>[] | undefined) ?? [];
  const find = (first: string) => owners.find((o) => o.vorname?.value === first && o.nachname?.value === "Steiner");
  const maria = find("Maria");
  const josef = find("Josef");
  const thomas = find("Thomas");
  if (!maria || !josef || !thomas) return NextResponse.json({ error: "Vorbefüllung unvollständig" }, { status: 500 });

  const data: FormData = {
    ...base,
    meldungsart: doc("Änderungsmeldung", "Firmenbuch (offener Antrag vom 2026-11-04)", 0.9),
    aenderung_stichtag: doc("2026-10-30"),
    aenderung_beschreibung: doc(
      "Abtretung eines Geschäftsanteils (Stammeinlage 5.000 €) von Maria Steiner an Thomas Steiner. Thomas Steiner hält danach 30 % und wird wirtschaftlicher Eigentümer.",
    ),
    melder_email: inp("m.steiner@alpenholz-moebel.at"),
    eigentuemer: [
      { ...maria, anteil: doc(35) },
      {
        ...thomas,
        geburtsort: doc("Graz", "Reisepass (Upload)", 0.97),
        staatsangehoerigkeit: doc("Österreich", "Reisepass (Upload)", 0.97),
        wohnsitzland: inp("Deutschland"),
        ausweis_art: doc("Reisepass", "Reisepass (Upload)", 0.97),
        ausweis_nummer: doc("P 4718293", "Reisepass (Upload)", 0.97),
        anteil: doc(30),
        kontrollart: doc("Beteiligung (Kapital und Stimmrechte)", "Firmenbuch (abgeleitet nach § 2 WiEReG)", 0.9),
        oberster_rechtstraeger: inp(""),
        treuhand: inp(false),
      },
      josef,
    ],
    erkl_sorgfalt: inp(true),
    erkl_richtig: inp(true),
    erkl_datum: inp(new Date().toISOString().slice(0, 10)),
  };

  const now = new Date().toISOString();
  const sub: Submission = {
    id: await nextSubmissionId("WE"),
    companyId: "alpenholz",
    dutyId: "wiereg-meldung",
    formId: "wiereg-meldung",
    data,
    status: "eingereicht",
    submittedAt: now,
    history: [{ at: now, status: "eingereicht", note: "Über Pflichtberichtsagent eingereicht", actor: "Maria Steiner" }],
  };
  await saveSubmission(sub);
  await markReviewStarted(sub.id);
  const job = runReview(sub.id);
  after(() => job.then(() => undefined).catch((e) => console.error(e)));
  return NextResponse.json({ ok: true, id: sub.id }, { status: 201 });
}
