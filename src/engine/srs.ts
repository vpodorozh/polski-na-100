/** Leitner spaced repetition — PLAN.md §3.3. */
import { addDays, daysBetween, EXAM_DATE } from "./dates";

export type Box = 1 | 2 | 3 | 4 | 5;
export const INTERVALS: Record<Box, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };

export interface ItemProgress {
  box: Box;
  due: string;
  attempts: number;
  correct: number;
  lastAt: string;
  lastCorrect: boolean;
}

export function intervalFor(box: Box, today: string, examDate = EXAM_DATE): number {
  const base = INTERVALS[box];
  const left = daysBetween(today, examDate);
  return left <= 14 ? Math.min(base, 7) : base;
}

/** Apply one answer to an item. */
export function review(prev: ItemProgress | undefined, correct: boolean, today: string, examDate = EXAM_DATE): ItemProgress {
  let box: Box;
  if (!prev) box = correct ? 3 : 1;
  else box = correct ? (Math.min(5, prev.box + 1) as Box) : 1;
  return {
    box,
    due: addDays(today, intervalFor(box, today, examDate)),
    attempts: (prev?.attempts ?? 0) + 1,
    correct: (prev?.correct ?? 0) + (correct ? 1 : 0),
    lastAt: today,
    lastCorrect: correct,
  };
}

export function isDue(p: ItemProgress | undefined, today: string): boolean {
  return !!p && p.due <= today;
}

/** 0 (weak) … 1 (strong) — used for "weakest" ordering. */
export function strength(p: ItemProgress | undefined): number {
  if (!p) return 0.5;
  const acc = p.attempts ? p.correct / p.attempts : 0;
  return 0.6 * ((p.box - 1) / 4) + 0.4 * acc - (p.lastCorrect ? 0 : 0.2);
}
