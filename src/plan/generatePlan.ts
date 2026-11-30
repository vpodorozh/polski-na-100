/** Study-plan generator — PLAN.md §7. Pure. */
import { addDays, daysBetween, mondayOf, EXAM_DATE } from "../engine/dates";

export type PlanItemKind = "module" | "essay-plan" | "essay" | "exam" | "review" | "holiday" | "final";

export interface PlanItem {
  id: string;
  kind: PlanItemKind;
  moduleId?: string;
  examId?: string;
  /** module item: which part of the module (1-based) and how many parts */
  part?: number;
  parts?: number;
  essayForm?: "rozprawka" | "przemowienie" | "opowiadanie";
}

export interface PlanWeek {
  index: number;      // 1-based
  start: string;      // Monday
  end: string;        // Sunday (or the day before the exam)
  phase: 1 | 2 | 3;
  /** Christmas-break week (most of it within 21 Dec – 6 Jan): only one module track, short reviews */
  light?: boolean;
  items: PlanItem[];
}

/** Days of the week [start, end] that fall within the Christmas break (21 Dec – 6 Jan). */
function breakDays(start: string, end: string): number {
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const md = d.slice(5);
    if (md >= "12-21" || md <= "01-06") n++;
  }
  return n;
}

/** A week is lighter when at least 4 of its days fall in the Christmas break. */
export function isChristmasWeek(start: string, end: string): boolean {
  return breakDays(start, end) >= 4;
}

export const TRACK_A = [
  "ortografia-interpunkcja", "skladnia", "czesci-mowy-fleksja", "tworzenie-wypowiedzi",
  "slowotworstwo-slownictwo", "teoria-literatury", "czytanie-ze-zrozumieniem",
];
export const TRACK_B = [
  "lektury-dramat", "lektury-xx-wiek", "lektury-mickiewicz-kochanowski",
  "lektury-proza-xix", "lektury-klasy-4-6", "lektury-motywy",
];
export const MOCK_EXAMS = ["egzamin-probny-1", "egzamin-probny-2", "egzamin-probny-3"];
const FORMS = ["rozprawka", "przemowienie", "opowiadanie"] as const;

export interface PlanOptions {
  start: string;
  examDate?: string;
  /** modules to leave out (already done) */
  skipModules?: string[];
  /** mock exams already taken */
  skipExams?: string[];
}

export function generatePlan(opts: PlanOptions): PlanWeek[] {
  const examDate = opts.examDate ?? EXAM_DATE;
  const first = mondayOf(opts.start);
  const W = Math.max(1, Math.floor(daysBetween(first, examDate) / 7));
  const phase3 = Math.min(W, Math.max(3, Math.round(0.25 * W)));
  const N = W - phase3;                       // weeks for modules
  const phase1 = Math.round((N * 8) / 17);
  const weeks: PlanWeek[] = [];
  for (let i = 0; i < W; i++) {
    const start = addDays(first, 7 * i);
    let end = addDays(start, 6);
    if (end >= examDate) end = addDays(examDate, -1);
    const phase: 1 | 2 | 3 = i >= N ? 3 : i < phase1 ? 1 : 2;
    const light = isChristmasWeek(start, end);
    weeks.push({ index: i + 1, start, end, phase, items: [], ...(light ? { light } : {}) });
  }
  const skip = new Set(opts.skipModules ?? []);
  const allSlots = weeks.slice(0, Math.max(0, N)).map((w) => w.index - 1);
  // Christmas weeks carry only the set-book track (reading fits the holidays); language modules pause.
  const normalSlots = allSlots.filter((w) => !weeks[w].light);
  const spread = (track: string[], slots: number[]) => {
    const mods = track.filter((m) => !skip.has(m));
    const S = slots.length;
    if (S === 0 || mods.length === 0) return;
    mods.forEach((m, k) => {
      const from = Math.floor((k * S) / mods.length);
      const to = Math.min(S, Math.max(from + 1, Math.floor(((k + 1) * S) / mods.length)));
      const parts = to - from;
      for (let s = from; s < to; s++) {
        const w = slots[s];
        weeks[w].items.push({ id: `${weeks[w].start}:modul:${m}:${s - from + 1}`, kind: "module", moduleId: m, part: s - from + 1, parts });
      }
    });
  };
  spread(TRACK_A, normalSlots.length ? normalSlots : allSlots);
  spread(TRACK_B, allSlots);

  // mock exams at ~55%, 85%, 95% of the timeline
  const examWeeks = new Set<number>();
  const skipExams = new Set(opts.skipExams ?? []);
  [0.55, 0.85, 0.95].forEach((p, i) => {
    const examId = MOCK_EXAMS[i];
    if (skipExams.has(examId)) return;
    let w = Math.min(W - 1, Math.max(0, Math.round(p * W) - 1));
    while ((examWeeks.has(w) || weeks[w].light) && w < W - 1) w++;
    examWeeks.add(w);
    weeks[w].items.push({ id: `${weeks[w].start}:egzamin:${examId}`, kind: "exam", examId });
  });

  // essays: weekly from week 3 (plans in phase 1, full essays later); phase 3: two timed essays
  let formIdx = 0;
  let phase3Essays = 0;
  for (const wk of weeks) {
    if (wk.index < 3) continue;
    const form = FORMS[formIdx % 3];
    if (wk.phase === 1) {
      wk.items.push({ id: `${wk.start}:plan`, kind: "essay-plan", essayForm: form }); formIdx++;
    } else if (wk.phase === 2) {
      wk.items.push({ id: `${wk.start}:wypracowanie`, kind: "essay", essayForm: form }); formIdx++;
    } else if (!examWeeks.has(wk.index - 1) && phase3Essays < 2 && wk.index < W) {
      wk.items.push({ id: `${wk.start}:wypracowanie`, kind: "essay", essayForm: form }); formIdx++; phase3Essays++;
    }
    if (wk.phase === 3) wk.items.push({ id: `${wk.start}:powtorki`, kind: "review" });
    else if (wk.light) wk.items.push({ id: `${wk.start}:przerwa`, kind: "holiday" });
  }
  if (weeks.length) {
    const last = weeks[weeks.length - 1];
    last.items.push({ id: `${last.start}:finisz`, kind: "final" });
  }
  return weeks;
}

/** Week that contains the given day (or undefined outside the plan). */
export function currentWeek(weeks: PlanWeek[], today: string): PlanWeek | undefined {
  return weeks.find((w) => w.start <= today && today <= w.end);
}
