// Duty overview for a company: deterministic applicability (state-curated catalogue) + next concrete deadline + burden.
import type { Company, Duty, Submission } from "@/lib/types";
import { DUTIES, checkApplicability, sizeClass } from "@/data/duties";
import { lookupFirmenbuchByCompany, lookupWiEReG } from "@/data/registers";
import type { DutyItem, DutyStatus } from "./types";
import { daysBetween, todayISO } from "./format";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));
const addDays = (isoDate: string, n: number) => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const lastDayOfMonth = (y: number, m: number) => utc(y, m + 1, 0);

const AT_HOLIDAYS = ["01-01", "01-06", "05-01", "08-15", "10-26", "11-01", "12-08", "12-25", "12-26"];
function nthWorkingDay(y: number, m: number, n: number): Date {
  let count = 0;
  for (let day = 1; day <= 31; day++) {
    const d = utc(y, m, day);
    const wd = d.getUTCDay();
    const md = iso(d).slice(5);
    if (wd === 0 || wd === 6 || AT_HOLIDAYS.includes(md)) continue;
    if (++count === n) return d;
  }
  return utc(y, m, 14);
}

/** First candidate date ≥ today from a monthly rule (monthOffset 0 = this month). */
function nextMonthly(today: string, rule: (y: number, m: number) => Date): string {
  const t = new Date(`${today}T00:00:00Z`);
  for (let i = 0; i < 3; i++) {
    const d = rule(t.getUTCFullYear(), t.getUTCMonth() + i);
    if (iso(d) >= today) return iso(d);
  }
  return iso(rule(t.getUTCFullYear(), t.getUTCMonth() + 3));
}

function nextYearly(today: string, month: number, day: number): string {
  const y = Number(today.slice(0, 4));
  const thisYear = iso(utc(y, month - 1, day));
  return thisYear >= today ? thisYear : iso(utc(y + 1, month - 1, day));
}

const MONTH_NAMES = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const monthName = (isoDate: string, back: number) => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - back, 1);
  return MONTH_NAMES[d.getUTCMonth()];
};

/** Change date of a pending Firmenbuch application, e.g. "Notariatsakt vom 30.10.2026". */
function pendingChangeDate(companyId: string): string | undefined {
  const p = lookupFirmenbuchByCompany(companyId)?.pendingApplications?.[0];
  const m = p?.subject.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
}

export function nextDeadline(company: Company, duty: Duty, reason: string, today = todayISO()): { date?: string; note?: string } {
  switch (duty.id) {
    case "wiereg-meldung": {
      const change = pendingChangeDate(company.id);
      if (change) return { date: addDays(change, 28), note: `Änderungsmeldung: 4 Wochen ab Abtretung vom ${change.split("-").reverse().join(".")}` };
      const due = lookupWiEReG(company.id)?.nextAnnualReviewDue;
      if (due) return { date: addDays(due, 28), note: "Jährliche Überprüfung (§ 3 Abs. 3 WiEReG) + 4 Wochen" };
      return {};
    }
    case "jahresabschluss-offenlegung": {
      const mm = Number(company.fiscalYearEnd.split("-")[0]);
      const y = Number(today.slice(0, 4));
      // Deadline for the last closed fiscal year; if already passed, the next one.
      let d = iso(lastDayOfMonth(y, mm - 1 + 9));
      if (d < today) d = iso(lastDayOfMonth(y + 1, mm - 1 + 9));
      return { date: d, note: `Jahresabschluss für das Geschäftsjahr ${Number(d.slice(0, 4)) - 1}` };
    }
    case "umsatzsteuervoranmeldung": {
      if (/quartal/i.test(reason)) {
        const d = nextMonthly(today, (y, m) => (m % 3 === 1 ? utc(y, m, 15) : utc(1970, 0, 1)));
        return { date: d, note: "UVA für das abgelaufene Quartal" };
      }
      const d = nextMonthly(today, (y, m) => utc(y, m, 15));
      return { date: d, note: `UVA für ${monthName(d, 2)}` };
    }
    case "zusammenfassende-meldung": {
      const d = nextMonthly(today, (y, m) => lastDayOfMonth(y, m));
      return { date: d, note: `ZM für ${monthName(d, 1)}` };
    }
    case "intrastat": {
      const d = nextMonthly(today, (y, m) => nthWorkingDay(y, m, 10));
      return { date: d, note: `Meldung für ${monthName(d, 1)}` };
    }
    case "konjunkturerhebung":
    case "mbgm": {
      const d = nextMonthly(today, (y, m) => utc(y, m, 15));
      return { date: d, note: `Meldung für ${monthName(d, 1)}` };
    }
    case "lohnzettel-l16":
      return { date: nextYearly(today, 2, 28), note: "Lohnzettel für das Kalenderjahr" };
    case "kommunalsteuererklaerung":
      return { date: nextYearly(today, 3, 31), note: "Jahreserklärung" };
    case "koerperschaftsteuererklaerung":
      return { date: nextYearly(today, 6, 30), note: "Elektronische Erklärung (ohne Quotenregelung)" };
    case "einkommensbericht":
      return { date: nextYearly(today, 3, 31), note: "Alle zwei Jahre im 1. Quartal" };
    case "eudr-sorgfaltserklaerung": {
      const sc = sizeClass(company);
      return { date: sc === "Kleinst" || sc === "klein" ? "2027-06-30" : "2026-12-30", note: "Anwendungsbeginn – danach vor jedem Inverkehrbringen" };
    }
    case "verpackung-lizenzierung":
      return { date: nextYearly(today, 3, 15), note: "Jahresmeldung an das Sammelsystem" };
    case "csrd-nachhaltigkeitsbericht": {
      const y = Number(today.slice(0, 4));
      return { date: iso(utc(y + 1, 8, 30)), note: "Mit dem Lagebericht" };
    }
    case "csddd-sorgfaltspflichten":
      return { date: "2029-07-26", note: "Anwendungsbeginn" };
    default:
      return {};
  }
}

function filingsPerYear(duty: Duty, reason: string): number {
  if (duty.id === "umsatzsteuervoranmeldung") return /quartal/i.test(reason) ? 4 : 12;
  if (duty.id === "einkommensbericht") return 0.5;
  if (duty.id === "abfallwirtschaftskonzept") return 1 / 7;
  if (duty.id === "eudr-sorgfaltserklaerung") return 12;
  switch (duty.frequency) {
    case "monatlich":
      return 12;
    case "quartalsweise":
      return 4;
    default:
      return 1;
  }
}

function statusFor(dutyId: string, deadline: string | undefined, today: string, submissions: Submission[], fpy: number): DutyStatus {
  // Only submissions of the current filing cycle count (last year's WiEReG confirmation does not cover a new change).
  const window = Math.min(365, 365 / Math.max(fpy, 1)) - 7;
  const sub = submissions.find((s) => s.dutyId === dutyId && daysBetween(s.submittedAt.slice(0, 10), today) <= window);
  if (sub) {
    if (sub.status === "genehmigt") return "erledigt";
    if (sub.status === "rueckfrage") return "rückfrage";
    if (sub.status === "eingereicht" || sub.status === "in_pruefung") return "eingereicht";
  }
  if (deadline && daysBetween(today, deadline) <= 14) return "fällig";
  return "offen";
}

export function buildDutyItems(company: Company, submissions: Submission[] = [], today = todayISO()): DutyItem[] {
  const items = DUTIES.map((duty): DutyItem => {
    const a = checkApplicability(company, duty);
    const dl = a.applies === "nein" ? {} : nextDeadline(company, duty, a.reason, today);
    const fpy = filingsPerYear(duty, a.reason);
    return {
      id: duty.id,
      title: duty.title,
      shortTitle: duty.shortTitle,
      category: duty.category,
      authority: duty.authority,
      legalBasis: duty.legalBasis,
      url: duty.risUrl ?? duty.eurLexUrl,
      applies: a.applies,
      reason: a.reason,
      frequency: duty.frequency,
      deadlineRule: duty.deadline,
      nextDeadline: dl.date,
      nextDeadlineNote: dl.note,
      status: statusFor(duty.id, dl.date, today, submissions, fpy),
      filingsPerYear: fpy,
      estMinutes: duty.estMinutes,
      costPerFilingEUR: duty.estCostEUR,
      annualCostEUR: Math.round(duty.estCostEUR * fpy),
      formId: duty.formId,
      assessedBy: "Regelwerk",
    };
  });
  const rank = { ja: 0, prüfen: 1, nein: 2 } as const;
  return items.sort((x, y) => rank[x.applies] - rank[y.applies] || (x.nextDeadline ?? "9999").localeCompare(y.nextDeadline ?? "9999"));
}

/** Documented demo assumption: the agent reduces effort per filing by about two thirds (3 h → 1 h, to be measured in the pilot). */
export const SAVINGS_SHARE = 2 / 3;
