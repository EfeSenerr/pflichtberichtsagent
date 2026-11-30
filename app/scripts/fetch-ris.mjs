// Fetches real Austrian legal text excerpts from the RIS OGD API (Bundesrecht konsolidiert)
// and writes them to src/data/legal/excerpts.json.
// Usage (from app/): node scripts/fetch-ris.mjs
// No external dependencies (Node >= 18, global fetch).
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const API = "https://data.bka.gv.at/ris/api/v2.6/Bundesrecht";
const FASSUNG = new Date().toISOString().slice(0, 10);
const MAX_CHARS = 2500;

// Gesetzesnummern (RIS) – verified via the OGD API.
const TARGETS = [
  { law: "WiEReG", gn: "20009980", typ: "Paragraph", nr: "2" },
  { law: "WiEReG", gn: "20009980", typ: "Paragraph", nr: "3" },
  { law: "WiEReG", gn: "20009980", typ: "Paragraph", nr: "5" },
  { law: "WiEReG", gn: "20009980", typ: "Paragraph", nr: "6" },
  { law: "WiEReG", gn: "20009980", typ: "Paragraph", nr: "15" },
  { law: "UGB", gn: "10001702", typ: "Paragraph", nr: "221" },
  { law: "UGB", gn: "10001702", typ: "Paragraph", nr: "277" },
  { law: "UStG 1994", gn: "10004873", typ: "Paragraph", nr: "21" },
  { law: "UStG 1994 – Binnenmarkt", gn: "10004929", typ: "Artikel", nr: "21", title: "Zusammenfassende Meldung", startAt: "Zusammenfassende Meldung" },
  { law: "KommStG 1993", gn: "10004841", typ: "Paragraph", nr: "11" },
  { law: "GlBG", gn: "20003395", typ: "Paragraph", nr: "11a" },
  { law: "EStG 1988", gn: "10004570", typ: "Paragraph", nr: "84" },
  { law: "ASVG", gn: "10008147", typ: "Paragraph", nr: "34" },
];

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function removeSrOnly(html) {
  // Remove <span class="sr-only">…</span> blocks including nested spans (RIS duplicates text for screen readers).
  let out = "";
  let i = 0;
  const open = /<span[^>]*class="[^"]*sr-only[^"]*"[^>]*>/gi;
  for (;;) {
    open.lastIndex = i;
    const m = open.exec(html);
    if (!m) break;
    out += html.slice(i, m.index);
    let depth = 1;
    let j = m.index + m[0].length;
    const tag = /<(\/?)span\b[^>]*>/gi;
    while (depth > 0) {
      tag.lastIndex = j;
      const t = tag.exec(html);
      if (!t) {
        j = html.length;
        break;
      }
      depth += t[1] ? -1 : 1;
      j = t.index + t[0].length;
    }
    i = j;
  }
  return out + html.slice(i);
}

function htmlToText(html) {
  let s = html;
  s = s.replace(/<head[\s\S]*?<\/head>/gi, "");
  s = s.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  s = removeSrOnly(s);
  s = s.replace(/<(h\d)[^>]*class="[^"]*sr-only[^"]*"[^>]*>[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h\d|li|tr|table)>/gi, "\n");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  s = s
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
  return s;
}

function trim(text) {
  if (text.length <= MAX_CHARS) return text;
  const cut = text.slice(0, MAX_CHARS);
  const lastBreak = Math.max(cut.lastIndexOf("\n"), cut.lastIndexOf(". "));
  return (lastBreak > MAX_CHARS * 0.6 ? cut.slice(0, lastBreak + 1) : cut).trim() + " […]";
}

async function fetchOne(t) {
  const num = t.nr.replace(/[a-z]$/, "");
  const q = new URLSearchParams({
    Applikation: "BrKons",
    Gesetzesnummer: t.gn,
    "Abschnitt.Typ": t.typ,
    "Abschnitt.Von": num,
    "Abschnitt.Bis": num,
    "Fassung.FassungVom": FASSUNG,
  });
  const j = await (await fetch(`${API}?${q}`)).json();
  let refs = j.OgdSearchResult?.OgdDocumentResults?.OgdDocumentReference;
  if (!refs) throw new Error(`no hits for ${t.law} ${t.nr}`);
  if (!Array.isArray(refs)) refs = [refs];
  const sign = t.typ === "Artikel" ? "Art." : "§";
  const wanted = `${sign} ${t.nr}`;
  const doc =
    refs.find((d) => (d.Data.Metadaten.Bundesrecht.BrKons.ArtikelParagraphAnlage ?? "").replace(/\s+/g, " ").trim() === wanted) ??
    refs[0];
  const meta = doc.Data.Metadaten;
  let cr = doc.Data.Dokumentliste.ContentReference;
  if (Array.isArray(cr)) cr = cr[0];
  let urls = cr.Urls.ContentUrl;
  if (!Array.isArray(urls)) urls = [urls];
  const htmlUrl = urls.find((u) => u.DataType === "Html").Url;
  const html = await (await fetch(htmlUrl)).text();
  const raw = htmlToText(html);
  const paragraph = meta.Bundesrecht.BrKons.ArtikelParagraphAnlage;
  // RIS documents start with a metadata block ("Kurztitel", "Kundmachungsorgan", … "Text"); the norm follows "Text".
  const all = raw.split("\n");
  const metaVal = (label) => {
    const i = all.indexOf(label);
    return i >= 0 && all[i + 1] ? all[i + 1] : undefined;
  };
  const textIdx = all.indexOf("Text");
  const body = textIdx >= 0 ? all.slice(textIdx + 1) : all;
  const paraIdx = body.findIndex((l) => /^(§|Art\.)\s*\d/.test(l));
  const title = paraIdx > 0 ? body[paraIdx - 1] : body[0] && !/^(§|Art\.)/.test(body[0]) ? body[0] : "";
  // Join enumeration markers ("1.", "a)", "(1)") with the following line for readability.
  const merged = [];
  for (const l of body) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && /^(\d+[a-z]?\.|[a-z]+\)|\(\d+[a-z]?\))$/.test(prev)) merged[merged.length - 1] = `${prev} ${l}`;
    else merged.push(l);
  }
  // Threshold annotations (e.g. UGB § 221 "Anm. 1: gemäß BGBl. II Nr. 318/2024 …") must survive trimming.
  const notes = merged.filter((l) => /Anm\. \d+:/.test(l)).join("\n");
  const start = t.startAt ? Math.max(0, merged.indexOf(t.startAt)) : 0;
  const main = merged.slice(start).join("\n").replace(/^(\(\d+[a-z]?\))(?=\S)/gm, "$1 ");
  const text = notes && main.length > MAX_CHARS ? `${trim(main, MAX_CHARS - notes.length - 1)}\n${notes}` : trim(main);
  const paraParam = t.typ === "Artikel" ? `Artikel=${t.nr}` : `Paragraf=${t.nr}`;
  return {
    id: `${t.law}-${t.nr}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    law: t.law,
    paragraph,
    title: t.title ?? title,
    text,
    url: `https://www.ris.bka.gv.at/NormDokument.wxe?Abfrage=Bundesnormen&Gesetzesnummer=${t.gn}&${paraParam}`,
    eli: meta.Allgemein?.DokumentUrl,
    kundmachung: metaVal("Kundmachungsorgan"),
    inKraftSeit: metaVal("Inkrafttretensdatum"),
    ausserKraft: metaVal("Außerkrafttretensdatum"),
    fetchedAt: new Date().toISOString(),
  };
}

const out = [];
for (const t of TARGETS) {
  try {
    const e = await fetchOne(t);
    out.push(e);
    console.log(`✓ ${e.law} ${e.paragraph} (${e.text.length} chars) – ${e.title}`);
  } catch (err) {
    console.error(`✗ ${t.law} ${t.nr}: ${err.message}`);
  }
}
const here = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(here, "..", "src", "data", "legal", "excerpts.json");
await mkdir(path.dirname(file), { recursive: true });
await writeFile(file, JSON.stringify(out, null, 2) + "\n", "utf8");
console.log(`wrote ${out.length} excerpts → ${file}`);
