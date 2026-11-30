/** Mock-exam scoring — CONTENT_SCHEMA.md §7, RESEARCH.md §3. */
import type { EssayScores, ExamFile, ExamTask } from "../content/schema";
import { ESSAY_SCORE_MAX } from "../content/schema";
import { grade, type AnyAnswer, type OpenAnswerValue } from "./grade";

export interface TaskScore {
  number: string;
  exerciseId: string;
  points: number;
  maxPoints: number;
  /** auto-graded fully correct (open: ≥ 75%) */
  correct: boolean;
  selfGraded: boolean;
  area: ExamArea;
}

export type ExamArea = "czytanie" | "lektura" | "jezyk" | "tworzenie" | "forma-uzytkowa" | "inne";

export function areaOf(subtopic: string): ExamArea {
  if (subtopic === "forma-uzytkowa") return "forma-uzytkowa";
  const p = subtopic.split("-")[0];
  return p === "czytanie" || p === "lektura" || p === "jezyk" || p === "tworzenie" ? p : "inne";
}

/**
 * Score one task. For open_answer, `selfGrade` = points she gave herself (sum of ticked rubric lines);
 * if absent, the ticked lines stored in the answer are used.
 */
export function scoreTask(task: ExamTask, answer: AnyAnswer | undefined, selfGrade?: number): TaskScore {
  const ex = task.exercise;
  const base = { number: task.number, exerciseId: ex.id, maxPoints: task.points, area: areaOf(ex.subtopic) };
  if (ex.type === "open_answer") {
    const fromRubric = grade(ex, answer as OpenAnswerValue).points;
    const p = Math.max(0, Math.min(task.points, selfGrade ?? fromRubric));
    return { ...base, points: p, correct: p / task.points >= 0.75, selfGraded: true };
  }
  const g = grade(ex, answer);
  let points: number;
  if (task.scoring === "proportional" && g.totalItems > 0) points = Math.floor((task.points * g.correctItems) / g.totalItems);
  else points = g.correct ? task.points : 0;
  return { ...base, points, correct: g.correct, selfGraded: false };
}

// ---------- essay (part II) ----------

export type LanguageRange = "szeroki" | "zadowalajacy" | "waski";

const LANGUAGE_TABLE: Record<LanguageRange, number[]> = {
  szeroki: [4, 3, 2, 1, 0],
  zadowalajacy: [3, 2, 1, 0, 0],
  waski: [2, 1, 0, 0, 0],
};

/** Criterion 6 lookup: zakres środków × number of language errors (≤4, 5–7, 8–10, 11–13, ≥14). */
export function languagePoints(range: LanguageRange, errors: number): number {
  const col = errors <= 4 ? 0 : errors <= 7 ? 1 : errors <= 10 ? 2 : errors <= 13 ? 3 : 4;
  return LANGUAGE_TABLE[range][col];
}

export function spellingPoints(errors: number): number {
  return errors <= 1 ? 2 : errors <= 3 ? 1 : 0;
}

export function punctuationPoints(errors: number): number {
  return errors <= 9 ? 1 : 0;
}

export interface EssayContext {
  words: number;
  /** no reference at all to the required / any set book → 0 for the whole essay */
  missingSetBook?: boolean;
}

export const ZERO_SCORES: EssayScores = {
  realizacjaTematu: 0, elementy: 0, kompetencjeLiterackie: 0, kompozycja: 0, styl: 0, jezyk: 0, ortografia: 0, interpunkcja: 0,
};

/** Apply the automatic CKE rules and clamp; returns effective scores and the total /20. */
export function applyEssayRules(raw: Partial<EssayScores>, ctx: EssayContext): { scores: EssayScores; total: number; notes: string[] } {
  const notes: string[] = [];
  const s: EssayScores = { ...ZERO_SCORES };
  for (const k of Object.keys(ESSAY_SCORE_MAX) as (keyof EssayScores)[]) {
    const v = Math.round(raw[k] ?? 0);
    s[k] = Math.max(0, Math.min(ESSAY_SCORE_MAX[k], v));
  }
  if (ctx.missingSetBook) {
    notes.push("Brak odwołania do lektury obowiązkowej – 0 punktów za całą pracę.");
    return { scores: { ...ZERO_SCORES }, total: 0, notes };
  }
  if (s.realizacjaTematu === 0) {
    notes.push("Realizacja tematu = 0 – praca otrzymuje 0 punktów we wszystkich kryteriach.");
    return { scores: { ...ZERO_SCORES }, total: 0, notes };
  }
  if (ctx.words <= 180) {
    notes.push(`Praca ma ${ctx.words} wyrazów (≤ 180) – oceniane są tylko kryteria 1–3.`);
    s.kompozycja = 0; s.styl = 0; s.jezyk = 0; s.ortografia = 0; s.interpunkcja = 0;
  }
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  return { scores: s, total, notes };
}

export function essayTotal(scores: EssayScores): number {
  return Object.values(scores).reduce((a, b) => a + b, 0);
}

// ---------- whole exam ----------

export interface ExamAttemptInput {
  answers: Record<string, unknown>;
  selfGrades: Record<string, number>;
  essayPoints?: number;
}

export interface ExamResult {
  tasks: TaskScore[];
  part1: number;
  part1Max: number;
  part2: number;
  part2Max: number;
  total: number;
  max: number;
  percent: number;
  byArea: Record<string, { points: number; max: number }>;
  wrongExerciseIds: string[];
}

export function scoreExam(exam: ExamFile, input: ExamAttemptInput): ExamResult {
  const tasks = exam.tasks.map((t) => scoreTask(t, input.answers[t.exercise.id] as AnyAnswer, input.selfGrades[t.exercise.id]));
  const part1 = tasks.reduce((s, t) => s + t.points, 0);
  const part1Max = tasks.reduce((s, t) => s + t.maxPoints, 0);
  const part2 = Math.max(0, Math.min(20, input.essayPoints ?? 0));
  const byArea: Record<string, { points: number; max: number }> = {};
  for (const t of tasks) {
    byArea[t.area] ??= { points: 0, max: 0 };
    byArea[t.area].points += t.points;
    byArea[t.area].max += t.maxPoints;
  }
  const max = part1Max + 20;
  return {
    tasks, part1, part1Max, part2, part2Max: 20, total: part1 + part2, max,
    percent: max ? Math.round((100 * (part1 + part2)) / max) : 0,
    byArea,
    wrongExerciseIds: tasks.filter((t) => t.points < t.maxPoints).map((t) => t.exerciseId),
  };
}
