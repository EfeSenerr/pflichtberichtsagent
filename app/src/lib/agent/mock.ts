import "server-only";
import { getCompany } from "@/data/companies";
import { sizeClass } from "@/data/duties";
import { buildDutyItems } from "./duties";
import { validateForm, type FieldUpdate } from "./form";
import { daysBetween, fmtDate, fmtEUR, fmtNum, relativeDays, shortLegal, todayISO } from "./format";
import { runTool, toolLabel, type ToolContext } from "./tools";
import type { ChatRequest, DutyItem } from "./types";

// Scripted, offline-capable replay. Uses the real deterministic tools so the UI receives the same events.

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((res) => {
    const t = setTimeout(res, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), res()), { once: true });
  });

const link = (d: DutyItem) => (d.url ? `[${shortLegal(d.legalBasis)}](${d.url})` : shortLegal(d.legalBasis));

export async function runMock(req: ChatRequest, ctx: ToolContext, signal?: AbortSignal) {
  const company = getCompany(ctx.companyId)!;
  const last = [...req.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const q = last.toLowerCase();
  let n = 0;

  const say = async (text: string) => {
    const parts = text.match(/\S+\s*|\s+/g) ?? [];
    for (const p of parts) {
      if (signal?.aborted) return;
      ctx.emit({ type: "text", delta: p });
      await sleep(p.includes("\n") ? 40 : 14 + Math.random() * 18, signal);
    }
  };
  const tool = async (name: string, args: Record<string, unknown> = {}, ms = 650) => {
    const id = `mock_${++n}`;
    const label = toolLabel(name, args, ctx);
    ctx.emit({ type: "tool_start", id, name, label });
    await sleep(ms, signal);
    const r = await runTool(name, args, ctx);
    ctx.emit({ type: "tool_end", id, name, label, summary: r.summary });
    return r.output as Record<string, unknown>;
  };

  await sleep(350, signal);
  const items = () => buildDutyItems(company, ctx.submissions);
  const email = last.match(/[^\s@]+@[^\s@]+\.[a-z]{2,}/i)?.[0];

  // 1) Document uploaded → read, apply, validate
  if (/hochgeladen|gesellschaftsvertrag|\.pdf|dokument/.test(q) && ctx.docs.length) {
    if (!ctx.form) await tool("prepare_form", { form_id: "wiereg-meldung" }, 500);
    const out = await tool("read_document", {}, 1600);
    const suggested = (out.suggested_updates as FieldUpdate[]) ?? [];
    if (suggested.length) await tool("update_form_fields", { updates: suggested }, 700);
    await tool("validate_form", {}, 450);
    const v = validateForm(ctx.form!);
    const missing = v.missing.map((m) => m.label);
    await say(
      `Ich habe den **Gesellschaftsvertrag samt Nachtrag vom 30.10.2026** gelesen (Notariatsakt Dr. Elisabeth Raffler):\n\n` +
        `- Maria Steiner hat **5 %** an Thomas Steiner abgetreten – neue Verteilung **35 / 30 / 35 %**.\n` +
        `- **Thomas Steiner** (30 %) überschreitet damit die 25 %-Schwelle und ist neu wirtschaftlicher Eigentümer. Geburtsort Graz, österreichischer Staatsbürger, Wohnsitz München – daher ist die **Reisepassnummer** anzugeben.\n` +
        `- Stichtag der Änderung: **30.10.2026**, keine Treuhand- oder Syndikatsvereinbarungen.\n\n` +
        `Ich habe ${suggested.length} Felder übernommen und als Quelle „Gesellschaftsvertrag.pdf“ markiert. ` +
        (missing.length
          ? `Es fehlt nur noch: **${missing.join(", ")}**. An welche Adresse soll die Bestätigung gehen?`
          : `Das Formular ist vollständig – bitte prüfen Sie die Angaben und klicken Sie auf **„An Behörde senden“**.`),
    );
    return;
  }

  // 2) User answers e-mail → fill + validate
  if (email && ctx.form) {
    await tool("update_form_fields", { updates: [{ field: "melder_email", value: email, source: "Ihre Eingabe" }] }, 450);
    await tool("validate_form", {}, 450);
    const v = validateForm(ctx.form!);
    await say(
      v.valid
        ? `Danke, ich habe **${email}** eingetragen. Die Prüfung ist bestanden:\n\n- Kapitalstruktur ergibt **100 %** (${v.capital.segments.map((s) => `${s.label} ${fmtNum(s.pct)} %`).join(", ")})\n- Alle Pflichtangaben vorhanden${v.deadline ? `\n- Meldefrist **${fmtDate(v.deadline.date)}** (${relativeDays(v.deadline.daysLeft)})` : ""}\n\nBitte prüfen Sie die Meldung rechts und klicken Sie auf **„An Behörde senden“**. Mit dem Absenden bestätigen Sie die Richtigkeit nach [§ 5 WiEReG](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009980&Paragraf=5).`
        : `Danke, ich habe **${email}** eingetragen. Offen ist noch: ${v.errors.map((e) => e.message).join("; ")}.`,
    );
    return;
  }

  // 3) Prepare WiEReG form
  if (/eigent(ü|ue)mer|wiereg|meldung vor|bereite/.test(q)) {
    await tool("get_company_profile", {}, 500);
    await tool("prepare_form", { form_id: "wiereg-meldung" }, 900);
    await tool("search_law", { query: "WiEReG § 5 Meldung Änderung 4 Wochen" }, 500);
    const v = validateForm(ctx.form!);
    const owners = v.missing.filter((m) => m.owner).map((m) => m.label);
    await say(
      `Ich habe die **Änderungsmeldung** rechts vorbereitet und aus Firmenbuch und WiEReG-Register vorbefüllt.\n\n` +
        `Im Firmenbuch ist eine **Abtretung von Geschäftsanteilen** vom 30.10.2026 beantragt. Änderungen sind binnen **4 Wochen** zu melden ([§ 5 Abs. 1 WiEReG](https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=20009980&Paragraf=5)) – Frist **27.11.2026**.\n\n` +
        `Bereits befüllt: Rechtsträgerdaten, Maria Steiner (direkt), Josef Steiner (indirekt über die Steiner Beteiligungs GmbH, 35 %).\n\n` +
        `Es fehlen:\n1. Neue Anteile nach der Abtretung (Marias 40 % sind der Stand vor dem Antrag)\n2. Für Thomas Steiner: ${owners.length ? owners.slice(0, 4).join(", ") : "Personendaten"}\n3. Datum der Änderung\n4. Ihre E-Mail-Adresse für die Bestätigung\n\n` +
        `Am schnellsten: Laden Sie den **Gesellschaftsvertrag mit Nachtrag** hoch – ich lese die Angaben daraus.`,
    );
    return;
  }

  // 4) Supply chain
  if (/lieferkette|csddd|lksg/.test(q)) {
    await tool("list_applicable_duties", {}, 900);
    await tool("search_law", { query: "CSDDD Lieferkette Sorgfaltspflichten" }, 450);
    const all = items();
    const csddd = all.find((d) => d.id === "csddd-sorgfaltspflichten");
    const csrd = all.find((d) => d.id === "csrd-nachhaltigkeitsbericht");
    const eudr = all.find((d) => d.id === "eudr-sorgfaltserklaerung");
    await say(
      `**Kurz: Nein – das EU-Lieferkettengesetz betrifft ${company.name} nicht.** Ein eigenes österreichisches Lieferkettengesetz gibt es nicht; maßgeblich ist die EU-Richtlinie CSDDD.\n\n` +
        (csddd ? `- **CSDDD** (${link(csddd)}): ${csddd.reason}\n` : "") +
        (csrd ? `- **CSRD-Nachhaltigkeitsbericht** (${link(csrd)}): ${csrd.reason}\n` : "") +
        (eudr && eudr.applies !== "nein"
          ? `\n**Aber:** Für Ihre Holzimporte gilt die **EU-Entwaldungsverordnung** (${link(eudr)}). ${eudr.reason} Nächste Frist: **${fmtDate(eudr.nextDeadline)}**.\n`
          : "") +
        `\nGroße Kunden können trotzdem Lieferkettendaten von Ihnen anfordern – das ist dann eine vertragliche, keine gesetzliche Pflicht.`,
    );
    return;
  }

  // 5) Savings
  if (/aufwand|sparen|kosten|einspar/.test(q)) {
    const out = await tool("estimate_savings", {}, 900);
    const rows = (out.pflichten as { pflicht: string; stunden_pro_jahr: number; kosten_pro_jahr_EUR: number }[]).sort((a, b) => b.kosten_pro_jahr_EUR - a.kosten_pro_jahr_EUR);
    await say(
      `Für die ${rows.length} zutreffenden Pflichten rechne ich mit rund **${fmtNum(out.summe_stunden_pro_jahr as number)} Stunden** bzw. **${fmtEUR(out.summe_kosten_pro_jahr_EUR as number)} pro Jahr** (Vollkosten 55 €/h).\n\n` +
        `Die größten Posten:\n${rows
          .slice(0, 4)
          .map((r) => `- ${r.pflicht}: ${fmtNum(r.stunden_pro_jahr)} h · ${fmtEUR(r.kosten_pro_jahr_EUR)}`)
          .join("\n")}\n\n` +
        `Mit dem Pflichtberichtsagenten sparen Sie geschätzt **${fmtNum(out.einsparung_stunden_pro_jahr as number)} Stunden** bzw. **${fmtEUR(out.einsparung_EUR_pro_jahr as number)} pro Jahr** – vor allem, weil Registerdaten nicht mehr abgetippt werden und Dokumente automatisch gelesen werden. ` +
        `Beispiel WiEReG-Änderungsmeldung: ca. 90 statt 15 Minuten.\n\n_Annahme: zwei Drittel weniger Aufwand je Meldung – im Pilot zu messen._`,
    );
    return;
  }

  // 6) Due this month
  if (/monat|fällig|faellig|frist|bald/.test(q)) {
    await tool("list_applicable_duties", { due_within_days: 31 }, 900);
    const today = todayISO();
    const due = items()
      .filter((d) => d.applies !== "nein" && d.nextDeadline && daysBetween(today, d.nextDeadline) <= 31 && daysBetween(today, d.nextDeadline) >= 0)
      .sort((a, b) => a.nextDeadline!.localeCompare(b.nextDeadline!));
    await say(
      due.length
        ? `In den nächsten 31 Tagen sind **${due.length} Meldungen** fällig:\n\n${due
            .map((d) => `- **${fmtDate(d.nextDeadline)}** – ${d.shortTitle} (${link(d)})${d.nextDeadlineNote ? ` · ${d.nextDeadlineNote}` : ""}`)
            .join("\n")}\n\n` +
            (due.some((d) => d.id === "wiereg-meldung")
              ? `Dringend ist die **WiEReG-Änderungsmeldung**: Die Abtretung vom 30.10.2026 ist bis **27.11.2026** zu melden. Soll ich die Meldung vorbereiten?`
              : `Die laufenden Meldungen erledigt in der Regel Ihre Steuerberatung.`)
        : "In den nächsten 31 Tagen ist keine Meldung fällig.",
    );
    return;
  }

  // 7) Default: overview of applicable duties
  await tool("get_company_profile", {}, 600);
  await tool("list_applicable_duties", {}, 1100);
  const all = items();
  const yes = all.filter((d) => d.applies !== "nein");
  const no = all.filter((d) => d.applies === "nein");
  const wiereg = yes.find((d) => d.id === "wiereg-meldung");
  const top = yes.filter((d) => d.id !== "wiereg-meldung").slice(0, 5);
  const notable = no.filter((d) => ["csrd-nachhaltigkeitsbericht", "csddd-sorgfaltspflichten", "intrastat"].includes(d.id));
  await say(
    `Auf Basis der Registerdaten (${company.firmenbuchNr}, ${company.employees} Beschäftigte, Größenklasse „${sizeClass(company)}“ nach § 221 UGB) treffen **${yes.length} Pflichten** auf ${company.name} zu.\n\n` +
      (wiereg
        ? `**Jetzt dringend:** ${wiereg.title} (${link(wiereg)}) – ${wiereg.reason} Frist **${fmtDate(wiereg.nextDeadline)}**.\n\n`
        : "") +
      `**Laufend:**\n${top.map((d) => `- ${d.shortTitle} (${link(d)}) – ${d.frequency}, nächste Frist ${fmtDate(d.nextDeadline)}`).join("\n")}\n` +
      (yes.length > top.length + (wiereg ? 1 : 0) ? `- und ${yes.length - top.length - (wiereg ? 1 : 0)} weitere (Liste links)\n` : "") +
      (notable.length ? `\n**Trifft nicht zu:**\n${notable.map((d) => `- ${d.shortTitle} (${link(d)}): ${d.reason}`).join("\n")}\n` : "") +
      (wiereg ? `\nSoll ich die Meldung der wirtschaftlichen Eigentümer vorbereiten?` : ""),
  );
}
