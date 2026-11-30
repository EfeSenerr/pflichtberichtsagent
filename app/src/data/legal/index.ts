// Echte Rechtstexte (Auszüge) aus dem RIS (OGD-API des Bundeskanzleramts), erzeugt mit scripts/fetch-ris.mjs.
// Demo-Suche: einfache BM25-Bewertung im Speicher – in Produktion Azure AI Search (hybride/semantische Suche).
import raw from "./excerpts.json";

export type LegalExcerpt = {
  id: string; // z. B. "wiereg-5"
  law: string; // z. B. "WiEReG"
  paragraph: string; // z. B. "§ 5"
  title: string;
  text: string;
  url: string; // RIS-Link
  eli?: string;
  kundmachung?: string;
  inKraftSeit?: string;
  ausserKraft?: string;
  fetchedAt?: string;
};

export const LEGAL_EXCERPTS: LegalExcerpt[] = raw as LegalExcerpt[];

const STOP = new Set(
  "der die das und oder ein eine einer eines einem einen ist sind wird werden zu zur zum im in an am auf aus bei mit nach von vor für über unter des dem den nicht auch als wie so dass daß sich es sie er wir ich ihr mein muss müssen welche welcher was wer wann wo ob gilt bzw abs z lit".split(" "),
);

const SYNONYMS: Record<string, string[]> = {
  eigentuemer: ["wirtschaftlich", "eigentuemer"],
  ubo: ["wirtschaftlich", "eigentuemer"],
  bilanz: ["jahresabschluss", "bilanzsumme"],
  frist: ["monat", "monate", "binnen", "spaetestens"],
  groesse: ["groessenklassen", "umsatzerloese", "bilanzsumme", "arbeitnehmer"],
  mwst: ["umsatzsteuer", "voranmeldung"],
  ust: ["umsatzsteuer", "voranmeldung"],
  lohn: ["lohnzettel", "arbeitslohn"],
  strafe: ["geldstrafe", "finanzvergehen", "zwangsstrafe"],
  gehalt: ["einkommensbericht", "entgelt"],
};

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

// Sehr einfaches Präfix-Stemming für deutsche Komposita/Flexion (z. B. "meldung" ↔ "meldungen").
const stem = (t: string) => (t.length > 6 ? t.slice(0, 6) : t);

type Doc = { ex: LegalExcerpt; tf: Map<string, number>; len: number };

const DOCS: Doc[] = LEGAL_EXCERPTS.map((ex) => {
  const tokens = tokenize(`${ex.law} ${ex.paragraph} ${ex.title} ${ex.title} ${ex.text}`).map(stem);
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { ex, tf, len: tokens.length };
});
const AVG_LEN = DOCS.reduce((a, d) => a + d.len, 0) / Math.max(DOCS.length, 1);
const DF = new Map<string, number>();
for (const d of DOCS) for (const t of d.tf.keys()) DF.set(t, (DF.get(t) ?? 0) + 1);

/** BM25-Suche über die Rechtstext-Auszüge. Gesetzesabkürzungen (z. B. "WiEReG", "UGB") und §-Nummern werden höher gewichtet. */
export function searchLegal(query: string, k = 4): (LegalExcerpt & { score: number })[] {
  const k1 = 1.4;
  const b = 0.75;
  const N = DOCS.length;
  const qTokens = tokenize(query).flatMap((t) => [t, ...(SYNONYMS[t] ?? [])]).map(stem);
  const paraMatch = query.match(/§\s*(\d+[a-z]?)/i);
  const results = DOCS.map((d) => {
    let score = 0;
    for (const t of new Set(qTokens)) {
      const f = d.tf.get(t);
      if (!f) continue;
      const df = DF.get(t) ?? 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      score += (idf * f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / AVG_LEN));
    }
    if (new RegExp(`\\b${d.ex.law.replace(/[^\w]/g, ".?")}\\b`, "i").test(query)) score += 2;
    if (paraMatch && d.ex.paragraph.replace(/[\s§.]/g, "").toLowerCase().replace(/^art/, "") === paraMatch[1].toLowerCase()) score += 3;
    return { ...d.ex, score: Math.round(score * 100) / 100 };
  });
  return results
    .filter((r) => r.score > 0)
    .sort((a, b2) => b2.score - a.score)
    .slice(0, k);
}

export function getLegalExcerpt(id: string): LegalExcerpt | undefined {
  return LEGAL_EXCERPTS.find((e) => e.id === id);
}
