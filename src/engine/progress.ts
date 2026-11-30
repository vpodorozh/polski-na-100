/** Progress store — pure logic (load / migrate / export / import). PLAN.md §4. */
import { review, type Box, type ItemProgress } from "./srs";
import { addDays, isValidISO, daysBetween } from "./dates";

export const STORAGE_KEY = "polish-exam/v1";
export const DEFAULT_START = "2026-11-30";

export type Theme = "auto" | "light" | "dark";

export interface ExamAttempt {
  examId: string;
  startedAt: string;              // ISO datetime
  finishedAt?: string;
  timed: boolean;
  answers: Record<string, unknown>;
  selfGrades: Record<string, number>;
  essay?: { topicId: string; text: string; scores?: Record<string, number> };
  pointsPart1?: number;
  pointsPart2?: number;
  /** extension: task currently shown (resume) */
  current?: number;
}

export interface EssayDraft {
  id: string;
  topicId: string;
  plan: unknown;
  text: string;
  updatedAt: string;
  scores?: Record<string, number>;
}

export interface ProgressV1 {
  version: 1;
  startedOn: string;
  settings: { sessionSize: number; theme: Theme };
  items: Record<string, ItemProgress>;
  theoryRead: string[];
  studyDays: string[];
  exams: ExamAttempt[];
  essays: EssayDraft[];
  planTicks: string[];
  /** extension: date of the last "Przelicz plan" (plan is regenerated from that date) */
  planRebuiltOn?: string;
}

/** Practice-session length (items) — "Długość sesji" in settings. */
export const SESSION_SIZES = [5, 10, 15, 20] as const;
export const DEFAULT_SESSION_SIZE = 10;
export function clampSessionSize(v: unknown): number {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_SESSION_SIZE;
  return Math.max(SESSION_SIZES[0], Math.min(SESSION_SIZES[SESSION_SIZES.length - 1], n));
}

export function emptyProgress(today: string): ProgressV1 {
  return {
    version: 1,
    startedOn: today < DEFAULT_START ? DEFAULT_START : today,
    settings: { sessionSize: DEFAULT_SESSION_SIZE, theme: "auto" },
    items: {},
    theoryRead: [],
    studyDays: [],
    exams: [],
    essays: [],
    planTicks: [],
  };
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function sanitizeItem(v: unknown): ItemProgress | undefined {
  if (!isObj(v)) return undefined;
  const box = Number(v.box);
  if (![1, 2, 3, 4, 5].includes(box) || !isValidISO(v.due)) return undefined;
  return {
    box: box as Box,
    due: v.due,
    attempts: Math.max(0, Number(v.attempts) || 0),
    correct: Math.max(0, Number(v.correct) || 0),
    lastAt: isValidISO(v.lastAt) ? v.lastAt : v.due,
    lastCorrect: v.lastCorrect === true,
  };
}

/** Throws when the object is not a usable progress document. */
export function sanitizeProgress(raw: unknown, today: string): ProgressV1 {
  if (!isObj(raw)) throw new Error("not an object");
  const migrated = migrate(raw);
  const base = emptyProgress(today);
  const settings = isObj(migrated.settings) ? migrated.settings : {};
  const items: Record<string, ItemProgress> = {};
  if (isObj(migrated.items)) {
    for (const [k, v] of Object.entries(migrated.items)) {
      const it = sanitizeItem(v);
      if (it) items[k] = it;
    }
  }
  return {
    version: 1,
    startedOn: isValidISO(migrated.startedOn) ? migrated.startedOn : base.startedOn,
    settings: {
      sessionSize: clampSessionSize(settings.sessionSize),
      theme: settings.theme === "light" || settings.theme === "dark" ? settings.theme : "auto",
    },
    items,
    theoryRead: strArr(migrated.theoryRead),
    studyDays: [...new Set(strArr(migrated.studyDays).filter(isValidISO))].sort(),
    exams: Array.isArray(migrated.exams) ? (migrated.exams.filter((e) => isObj(e) && typeof e.examId === "string" && typeof e.startedAt === "string").map((e) => ({
      ...(e as unknown as ExamAttempt),
      answers: isObj((e as Obj).answers) ? ((e as Obj).answers as Record<string, unknown>) : {},
      selfGrades: isObj((e as Obj).selfGrades) ? ((e as Obj).selfGrades as Record<string, number>) : {},
      timed: (e as Obj).timed !== false,
    }))) : [],
    essays: Array.isArray(migrated.essays) ? (migrated.essays.filter((e) => isObj(e) && typeof e.id === "string" && typeof e.topicId === "string").map((e) => ({
      ...(e as unknown as EssayDraft),
      text: typeof (e as Obj).text === "string" ? ((e as Obj).text as string) : "",
    }))) : [],
    planTicks: strArr(migrated.planTicks),
    ...(isValidISO(migrated.planRebuiltOn) ? { planRebuiltOn: migrated.planRebuiltOn } : {}),
  };
}

/** Version migrations. Only v1 exists; documents without a version are treated as v1. */
export function migrate(raw: Obj): Obj {
  const v = raw.version ?? 1;
  if (v !== 1) throw new Error(`unsupported version ${String(v)}`);
  return raw;
}

export type LoadNotice = "corrupted" | undefined;

export function parseProgress(json: string | null, today: string): { progress: ProgressV1; notice?: LoadNotice } {
  if (json === null || json === "") return { progress: emptyProgress(today) };
  try {
    return { progress: sanitizeProgress(JSON.parse(json), today) };
  } catch {
    return { progress: emptyProgress(today), notice: "corrupted" };
  }
}

export function exportProgress(p: ProgressV1): string {
  return JSON.stringify({ app: "polski-na-100", exportedAt: new Date().toISOString(), ...p }, null, 2);
}

export function importProgress(text: string, today: string): { ok: true; progress: ProgressV1 } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Plik nie jest poprawnym plikiem JSON." };
  }
  if (!isObj(raw) || raw.version !== 1 || !isObj(raw.items)) return { ok: false, error: "To nie jest plik z postępami tej aplikacji." };
  try {
    const { app: _app, exportedAt: _e, ...rest } = raw;
    return { ok: true, progress: sanitizeProgress(rest, today) };
  } catch (e) {
    return { ok: false, error: `Nie udało się wczytać pliku: ${(e as Error).message}` };
  }
}

// ---------- updates ----------

export function recordAnswer(p: ProgressV1, key: string, correct: boolean, today: string): ProgressV1 {
  return {
    ...p,
    items: { ...p.items, [key]: review(p.items[key], correct, today) },
    studyDays: p.studyDays.includes(today) ? p.studyDays : [...p.studyDays, today].sort(),
  };
}

/** Put items into box 1, due tomorrow (e.g. wrong exam tasks sent to Powtórki). */
export function sendToReview(p: ProgressV1, keys: string[], today: string): ProgressV1 {
  const items = { ...p.items };
  for (const k of keys) {
    const prev = items[k];
    items[k] = {
      box: 1, due: addDays(today, 1), attempts: (prev?.attempts ?? 0) + 1, correct: prev?.correct ?? 0, lastAt: today, lastCorrect: false,
    };
  }
  return { ...p, items };
}

/** Consecutive study days ending today or yesterday. */
export function streak(studyDays: string[], today: string): number {
  const set = new Set(studyDays);
  let d = set.has(today) ? today : addDays(today, -1);
  if (!set.has(d)) return 0;
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function daysToExam(today: string, exam = "2027-05-10"): number {
  return Math.max(0, daysBetween(today, exam));
}
