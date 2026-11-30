// Formatierung nach österreichischer Konvention (Intl de-AT).
const nf0 = new Intl.NumberFormat("de-AT", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const eur2 = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR" });
const eur0 = new Intl.NumberFormat("de-AT", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const dFmt = new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Vienna" });
const dtFmt = new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" });
const tFmt = new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Vienna" });

export const fmtNum = (n: number) => nf0.format(n);
export const fmtPct = (n: number) => `${nf0.format(n)} %`;

/** Euro, große Beträge kompakt ("1,9 Mio. €", "540 Mio. €", "20 Mrd. €"). */
export function fmtEur(n: number, opts: { exact?: boolean } = {}) {
  if (opts.exact) return Math.abs(n) < 100 && n % 1 !== 0 ? eur2.format(n) : eur0.format(n);
  const a = Math.abs(n);
  if (a >= 1e9) return `${nf1.format(n / 1e9)} Mrd. €`;
  if (a >= 1e7) return `${nf0.format(n / 1e6)} Mio. €`;
  if (a >= 1e6) return `${nf1.format(n / 1e6)} Mio. €`;
  if (a >= 1e4) return `${nf0.format(n / 1e3)} Tsd. €`;
  return n % 1 !== 0 ? eur2.format(n) : eur0.format(n);
}

export const fmtDate = (iso: string) => {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return Number.isNaN(d.getTime()) ? iso : dFmt.format(d);
};
export const fmtDateTime = (iso: string) => dtFmt.format(new Date(iso));
export const fmtTime = (iso: string | number) => tFmt.format(new Date(iso));

const rtf = new Intl.RelativeTimeFormat("de-AT", { numeric: "auto" });
export function fmtRelative(iso: string, now = Date.now()) {
  const diff = (new Date(iso).getTime() - now) / 1000;
  const a = Math.abs(diff);
  if (a < 45) return "gerade eben";
  if (a < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (a < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return fmtDate(iso);
}

export function fmtDuration(ms: number) {
  const h = ms / 3_600_000;
  if (h < 1) return `${nf0.format(Math.max(1, ms / 60_000))} min`;
  if (h < 48) return `${nf1.format(h)} h`;
  return `${nf1.format(h / 24)} Tage`;
}
