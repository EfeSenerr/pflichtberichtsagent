// German (Austrian) formatting helpers – shared by client and server.
const eur0 = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Vienna" });
const dateLong = new Intl.DateTimeFormat("de-AT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Vienna" });
const timeFmt = new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });

export const fmtEUR = (n: number) => eur0.format(n);
export const fmtNum = (n: number) => num.format(n);
export const fmtPct = (n: number) => `${num.format(n)} %`;

const toDate = (iso: string) => (iso.length === 10 ? new Date(`${iso}T12:00:00Z`) : new Date(iso));
export const fmtDate = (iso?: string | null) => (iso ? dateFmt.format(toDate(iso)) : "–");
export const fmtDateLong = (iso?: string | null) => (iso ? dateLong.format(toDate(iso)) : "–");
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));
export const fmtDateTime = (iso: string) => `${dateFmt.format(new Date(iso))}, ${timeFmt.format(new Date(iso))}`;

export const fmtHours = (minutes: number) => {
  const h = minutes / 60;
  return h < 1 ? `${Math.round(minutes)} min` : `${num.format(Math.round(h * 10) / 10)} h`;
};

/** ISO date (YYYY-MM-DD) of "today" in Vienna. DEMO_TODAY can pin the demo date on the server. */
export function todayISO(): string {
  const pinned = typeof process !== "undefined" ? process.env?.DEMO_TODAY : undefined;
  if (pinned) return pinned;
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vienna" }).format(new Date());
}

export function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((toDate(toISO).getTime() - toDate(fromISO).getTime()) / 86_400_000);
}

export function relativeDays(days: number): string {
  if (days === 0) return "heute";
  if (days === 1) return "morgen";
  if (days === -1) return "seit gestern überfällig";
  if (days < 0) return `seit ${-days} Tagen überfällig`;
  return `in ${days} Tagen`;
}

/** Short citation label, e.g. "§ 5 WiEReG iVm §§ 2, 3 WiEReG" → "§ 5 WiEReG". */
export const shortLegal = (s: string) => s.split(/\s+(?:iVm|idF|i\.V\.m\.)\s+|;\s*|\s+\((?!EU\))/)[0].trim();

