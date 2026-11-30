/** Local-date helpers. All dates are "YYYY-MM-DD" strings in local time. */
export const EXAM_DATE = "2027-05-10";

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0);
}

export function addDays(s: string, n: number): string {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
}

export function isValidISO(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISO(fromISO(s)) === s;
}

/** Monday of the week containing s. */
export function mondayOf(s: string): string {
  const d = fromISO(s);
  const dow = (d.getDay() + 6) % 7;
  return addDays(s, -dow);
}

let clock: () => Date = () => new Date();
/** Injectable "today" (tests, e2e via localStorage key polish-exam/today). */
export function setClock(fn: () => Date) { clock = fn; }
export function now(): Date { return clock(); }
export function today(): string { return toISO(clock()); }

const MONTHS = ["stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca", "lipca", "sierpnia", "września", "października", "listopada", "grudnia"];
export function formatDatePL(s: string): string {
  const d = fromISO(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
export function formatShortPL(s: string): string {
  const d = fromISO(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
