/** Grading per exercise type (pure). CONTENT_SCHEMA.md §5. */
import type {
  Exercise, FillBlank, FindError, InlineChoice, InsertPunctuation, Matching, MultipleChoice, OpenAnswer,
  Ordering, Reading, SentenceAnalysis, SingleChoice, TrueFalse, Flashcard,
} from "../content/schema";
import { matchBlank, type BlankVerdict } from "./normalize";
import { parseFindError, parsePunctuation } from "./tokens";

export type SingleAnswer = string | null;
export type MultipleAnswer = string[];
export type TrueFalseAnswer = (boolean | null)[];
export type MatchingAnswer = Record<string, string>;
export type BlanksAnswer = Record<string, string>;
export type OrderingAnswer = string[];
/** indices of clicked tokens (find_error) or of toggled slots (insert_punctuation) */
export type IndexSetAnswer = number[];
/** label per segment index (null = not set) */
export type SegmentsAnswer = (string | null)[];
export interface OpenAnswerValue { text: string; ticked: number[] }
export interface FlashcardAnswer { known: boolean }
export type ReadingAnswer = Record<string, unknown>;

export type AnyAnswer =
  | SingleAnswer | MultipleAnswer | TrueFalseAnswer | MatchingAnswer | BlanksAnswer | OrderingAnswer
  | IndexSetAnswer | SegmentsAnswer | OpenAnswerValue | FlashcardAnswer | ReadingAnswer;

export interface ItemResult {
  key: string;
  correct: boolean;
  verdict?: BlankVerdict;
}

export interface GradeResult {
  correct: boolean;
  items: ItemResult[];
  correctItems: number;
  totalItems: number;
  points: number;
  maxPoints: number;
  /** reading: per-question results */
  questions?: Record<string, GradeResult>;
}

function result(items: ItemResult[], maxPoints: number, singleItem = false): GradeResult {
  const correctItems = items.filter((i) => i.correct).length;
  const correct = items.length > 0 && correctItems === items.length;
  return {
    correct,
    items,
    correctItems: singleItem ? (correct ? 1 : 0) : correctItems,
    totalItems: singleItem ? 1 : items.length,
    points: correct ? maxPoints : 0,
    maxPoints,
  };
}

const pts = (e: { points?: number }) => e.points ?? 1;

export function gradeSingle(e: SingleChoice, a: SingleAnswer | undefined): GradeResult {
  return result([{ key: "answer", correct: a === e.answer }], pts(e), true);
}

export function gradeMultiple(e: MultipleChoice, a: MultipleAnswer | undefined): GradeResult {
  const sel = new Set(a ?? []);
  const items = e.options.map((o) => ({ key: o.id, correct: sel.has(o.id) === e.answer.includes(o.id) }));
  return result(items, pts(e), true);
}

export function gradeTrueFalse(e: TrueFalse, a: TrueFalseAnswer | undefined): GradeResult {
  return result(e.statements.map((s, i) => ({ key: String(i), correct: (a ?? [])[i] === s.answer })), pts(e));
}

export function gradeMatching(e: Matching, a: MatchingAnswer | undefined): GradeResult {
  return result(e.left.map((l) => ({ key: l.id, correct: (a ?? {})[l.id] === e.answer[l.id] })), pts(e));
}

export function gradeFillBlank(e: FillBlank, a: BlanksAnswer | undefined): GradeResult {
  return result(
    e.blanks.map((b) => {
      const verdict = matchBlank((a ?? {})[b.id] ?? "", b.accepted, e.caseSensitive === true);
      return { key: b.id, correct: verdict === "correct", verdict };
    }),
    pts(e),
  );
}

export function gradeInlineChoice(e: InlineChoice, a: BlanksAnswer | undefined): GradeResult {
  return result(e.gaps.map((g) => ({ key: g.id, correct: (a ?? {})[g.id] === g.answer })), pts(e));
}

export function gradeOrdering(e: Ordering, a: OrderingAnswer | undefined): GradeResult {
  const order = a ?? e.items.map((i) => i.id);
  const items = e.answer.map((id, i) => ({ key: id, correct: order[i] === id }));
  return result(items, pts(e), true);
}

/** Exact-set comparison of clicked tokens with marked error tokens. Items = every token that is wrong to click / not click. */
export function gradeFindError(e: FindError, a: IndexSetAnswer | undefined): GradeResult {
  const sel = new Set(a ?? []);
  const tokens = parseFindError(e.text);
  const items = tokens
    .filter((t) => t.isError || sel.has(t.index))
    .map((t) => ({ key: String(t.index), correct: t.isError === sel.has(t.index) }));
  if (items.length === 0) items.push({ key: "none", correct: false });
  return result(items, pts(e), true);
}

export function gradeInsertPunctuation(e: InsertPunctuation, a: IndexSetAnswer | undefined): GradeResult {
  const sel = new Set(a ?? []);
  const tokens = parsePunctuation(e.text);
  const items = tokens
    .filter((t) => t.slot && (t.comma || sel.has(t.index)))
    .map((t) => ({ key: String(t.index), correct: t.comma === sel.has(t.index) }));
  return result(items, pts(e), true);
}

export function gradeSentenceAnalysis(e: SentenceAnalysis, a: SegmentsAnswer | undefined): GradeResult {
  const items = e.segments
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.label !== null)
    .map(({ s, i }) => ({ key: String(i), correct: (a ?? [])[i] === s.label }));
  return result(items, pts(e));
}

export function openMaxPoints(e: OpenAnswer): number {
  return e.rubric.reduce((s, r) => s + r.points, 0);
}

/** Self-graded: correct iff ticked ≥ 75% of max points. */
export function gradeOpenAnswer(e: OpenAnswer, a: OpenAnswerValue | undefined): GradeResult {
  const max = openMaxPoints(e);
  const ticked = new Set(a?.ticked ?? []);
  const got = e.rubric.reduce((s, r, i) => s + (ticked.has(i) ? r.points : 0), 0);
  const items = e.rubric.map((_, i) => ({ key: String(i), correct: ticked.has(i) }));
  return {
    correct: max > 0 && got / max >= 0.75,
    items,
    correctItems: items.filter((i) => i.correct).length,
    totalItems: items.length,
    points: got,
    maxPoints: max,
  };
}

export function gradeFlashcard(_e: Flashcard, a: FlashcardAnswer | undefined): GradeResult {
  return result([{ key: "known", correct: a?.known === true }], 1, true);
}

export function gradeReading(e: Reading, a: ReadingAnswer | undefined): GradeResult {
  const questions: Record<string, GradeResult> = {};
  for (const q of e.questions) questions[q.id] = grade(q, (a ?? {})[q.id] as AnyAnswer);
  const qs = Object.values(questions);
  return {
    correct: qs.every((q) => q.correct),
    items: e.questions.map((q) => ({ key: q.id, correct: questions[q.id].correct })),
    correctItems: qs.filter((q) => q.correct).length,
    totalItems: qs.length,
    points: qs.reduce((s, q) => s + q.points, 0),
    maxPoints: qs.reduce((s, q) => s + q.maxPoints, 0),
    questions,
  };
}

/** Grade any exercise. Missing answer = wrong. */
export function grade(e: Exercise, answer: AnyAnswer | undefined): GradeResult {
  switch (e.type) {
    case "single_choice": return gradeSingle(e, answer as SingleAnswer);
    case "multiple_choice": return gradeMultiple(e, answer as MultipleAnswer);
    case "true_false": return gradeTrueFalse(e, answer as TrueFalseAnswer);
    case "matching": return gradeMatching(e, answer as MatchingAnswer);
    case "fill_blank": return gradeFillBlank(e, answer as BlanksAnswer);
    case "inline_choice": return gradeInlineChoice(e, answer as BlanksAnswer);
    case "ordering": return gradeOrdering(e, answer as OrderingAnswer);
    case "find_error": return gradeFindError(e, answer as IndexSetAnswer);
    case "insert_punctuation": return gradeInsertPunctuation(e, answer as IndexSetAnswer);
    case "sentence_analysis": return gradeSentenceAnalysis(e, answer as SegmentsAnswer);
    case "open_answer": return gradeOpenAnswer(e, answer as OpenAnswerValue);
    case "flashcard": return gradeFlashcard(e, answer as FlashcardAnswer);
    case "reading": return gradeReading(e, answer as ReadingAnswer);
  }
}

/** Is the answer complete enough to press "Sprawdź"? */
export function isAnswered(e: Exercise, a: AnyAnswer | undefined): boolean {
  if (a === undefined || a === null) return e.type === "ordering" || e.type === "find_error" || e.type === "insert_punctuation";
  switch (e.type) {
    case "single_choice": return typeof a === "string";
    case "multiple_choice": return Array.isArray(a) && a.length > 0;
    case "true_false": return Array.isArray(a) && e.statements.every((_, i) => typeof (a as TrueFalseAnswer)[i] === "boolean");
    case "matching": return e.left.every((l) => !!(a as MatchingAnswer)[l.id]);
    case "fill_blank": return e.blanks.some((b) => ((a as BlanksAnswer)[b.id] ?? "").trim() !== "");
    case "inline_choice": return e.gaps.every((g) => !!(a as BlanksAnswer)[g.id]);
    case "ordering": case "find_error": case "insert_punctuation": return true;
    case "sentence_analysis": return e.segments.every((s, i) => s.label === null || !!(a as SegmentsAnswer)[i]);
    case "open_answer": return ((a as OpenAnswerValue).text ?? "").trim().length > 0;
    case "flashcard": return typeof (a as FlashcardAnswer).known === "boolean";
    case "reading": return e.questions.every((q) => isAnswered(q, (a as ReadingAnswer)[q.id] as AnyAnswer));
  }
}

/** Progress keys of an exercise (reading: its question ids). */
export function progressKeys(e: Exercise): string[] {
  return e.type === "reading" ? e.questions.map((q) => q.id) : [e.id];
}
