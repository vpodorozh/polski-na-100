/**
 * Content loader. Files are picked up with import.meta.glob, so missing / added files just work.
 * The "@content" alias points to src/content (or to tests/fixtures/content when CONTENT_DIR is set — e2e).
 * Malformed items are dropped instead of crashing the app (the build-time validator reports them).
 */
import type {
  EssayFile, ExamFile, Exercise, LekturaProfile, ModuleFile, TheoryCard, SubExercise, EssayTopic,
} from "./schema";
import { EXERCISE_TYPES } from "./schema";
import type { PoolItem } from "../engine/session";

const moduleFiles = import.meta.glob("@content/modules/*.json", { eager: true, import: "default" }) as Record<string, unknown>;
const examFiles = import.meta.glob("@content/exams/*.json", { eager: true, import: "default" }) as Record<string, unknown>;
const essayFiles = import.meta.glob("@content/wypracowanie.json", { eager: true, import: "default" }) as Record<string, unknown>;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const arr = <T = unknown>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const s = (v: unknown) => typeof v === "string";

/** Minimal structural check of what the UI relies on. */
export function isRenderable(e: unknown, nested = false): e is Exercise {
  if (!isObj(e) || !s(e.id) || !s(e.prompt) || !s(e.subtopic)) return false;
  if (!EXERCISE_TYPES.includes(e.type as never)) return false;
  if (![1, 2, 3].includes(e.difficulty as number)) e.difficulty = 2;
  if (!Array.isArray(e.tags)) e.tags = [];
  const items = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((x) => isObj(x) || s(x));
  switch (e.type) {
    case "single_choice": return items(e.options) && s(e.answer);
    case "multiple_choice": return items(e.options) && Array.isArray(e.answer);
    case "true_false": return items(e.statements);
    case "matching": return items(e.left) && items(e.right) && isObj(e.answer);
    case "fill_blank": return s(e.text) && items(e.blanks) && arr<Obj>(e.blanks).every((b) => isObj(b) && Array.isArray(b.accepted));
    case "inline_choice": return s(e.text) && items(e.gaps) && arr<Obj>(e.gaps).every((g) => isObj(g) && Array.isArray(g.options));
    case "ordering": return items(e.items) && Array.isArray(e.answer);
    case "find_error": case "insert_punctuation": return s(e.text);
    case "sentence_analysis": return Array.isArray(e.labels) && items(e.segments);
    case "open_answer": return s(e.modelAnswer) && items(e.rubric);
    case "flashcard": return !nested && s(e.back);
    case "reading":
      if (nested || !isObj(e.passage) || !s(e.passage.text) || !Array.isArray(e.questions)) return false;
      e.questions = e.questions.filter((q) => isRenderable(q, true));
      return (e.questions as unknown[]).length > 0;
  }
  return false;
}

function loadModule(path: string, raw: unknown): ModuleFile | undefined {
  if (!isObj(raw) || raw.kind !== "module") return undefined;
  const id = path.split("/").pop()!.replace(/\.json$/, "");
  const m = raw as unknown as ModuleFile;
  return {
    ...m,
    id,
    title: s(m.title) ? m.title : id,
    description: s(m.description) ? m.description : "",
    order: typeof m.order === "number" ? m.order : 99,
    subtopics: arr<Obj>(m.subtopics).filter((x) => isObj(x) && s(x.id)).map((x) => ({ id: String(x.id), title: s(x.title) ? String(x.title) : String(x.id) })),
    theory: arr<TheoryCard>(m.theory).filter((c) => isObj(c) && s(c.id) && s(c.body)),
    exercises: arr(m.exercises).filter((e) => isRenderable(e)) as Exercise[],
    lektury: arr<LekturaProfile>(m.lektury).filter((p) => isObj(p) && s(p.id) && s(p.title)),
  };
}

function loadExam(path: string, raw: unknown): ExamFile | undefined {
  if (!isObj(raw) || raw.kind !== "exam" || !Array.isArray(raw.tasks) || !Array.isArray(raw.passages)) return undefined;
  const id = path.split("/").pop()!.replace(/\.json$/, "");
  const e = raw as unknown as ExamFile;
  const tasks = e.tasks.filter((t) => isObj(t) && typeof t.points === "number" && isRenderable(t.exercise, true));
  const topics = arr<EssayTopic>(e.essayTopics).filter((t) => isObj(t) && s(t.id) && s(t.prompt));
  if (!tasks.length) return undefined;
  return { ...e, id, tasks, essayTopics: topics as ExamFile["essayTopics"] };
}

function loadEssay(raw: unknown): EssayFile | undefined {
  if (!isObj(raw) || raw.kind !== "essay") return undefined;
  const e = raw as unknown as EssayFile;
  return {
    ...e,
    guides: arr(e.guides).filter((g) => isObj(g) && s(g.body)) as EssayFile["guides"],
    topics: arr<EssayTopic>(e.topics).filter((t) => isObj(t) && s(t.id) && s(t.prompt) && s(t.form)).map((t) => ({
      ...t, requirements: arr(t.requirements), motifs: arr(t.motifs), suggestedLektury: arr(t.suggestedLektury), planHints: arr(t.planHints),
    })),
    modelEssays: arr(e.modelEssays).filter((m) => isObj(m) && Array.isArray(m.paragraphs) && isObj(m.scores)) as EssayFile["modelEssays"],
    phraseBank: arr(e.phraseBank).filter((g) => isObj(g) && Array.isArray(g.phrases)) as EssayFile["phraseBank"],
  };
}

export interface Content {
  modules: ModuleFile[];
  moduleById: Record<string, ModuleFile>;
  /** module exercises for practice */
  pool: PoolItem[];
  /** module exercises + exam tasks (review of exam mistakes) */
  reviewPool: PoolItem[];
  exams: ExamFile[];
  examById: Record<string, ExamFile>;
  essay?: EssayFile;
  profiles: Record<string, { profile: LekturaProfile; moduleId: string }>;
  exerciseById: Record<string, { exercise: Exercise | SubExercise; moduleId: string }>;
}

export function buildContent(
  mods: Record<string, unknown>, exams: Record<string, unknown>, essays: Record<string, unknown>,
): Content {
  const modules = Object.entries(mods).map(([p, d]) => loadModule(p, d)).filter((m): m is ModuleFile => !!m).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const examList = Object.entries(exams).map(([p, d]) => loadExam(p, d)).filter((e): e is ExamFile => !!e).sort((a, b) => a.id.localeCompare(b.id, "pl", { numeric: true }));
  const essay = Object.values(essays).map(loadEssay).find(Boolean);
  const pool: PoolItem[] = modules.flatMap((m) => m.exercises.map((exercise) => ({ exercise, moduleId: m.id })));
  const examPool: PoolItem[] = examList.flatMap((e) => e.tasks.map((t) => ({ exercise: t.exercise as Exercise, moduleId: e.id })));
  const profiles: Content["profiles"] = {};
  for (const m of modules) for (const p of m.lektury ?? []) if (!profiles[p.id]) profiles[p.id] = { profile: p, moduleId: m.id };
  const exerciseById: Content["exerciseById"] = {};
  for (const p of [...pool, ...examPool]) {
    exerciseById[p.exercise.id] = p;
    if (p.exercise.type === "reading") for (const q of p.exercise.questions) exerciseById[q.id] = { exercise: q, moduleId: p.moduleId };
  }
  return {
    modules,
    moduleById: Object.fromEntries(modules.map((m) => [m.id, m])),
    pool,
    reviewPool: [...pool, ...examPool],
    exams: examList,
    examById: Object.fromEntries(examList.map((e) => [e.id, e])),
    essay,
    profiles,
    exerciseById,
  };
}

export const content: Content = buildContent(moduleFiles, examFiles, essayFiles);

export function theoryFor(moduleId: string, subtopic: string): TheoryCard[] {
  return content.moduleById[moduleId]?.theory.filter((t) => t.subtopic === subtopic) ?? [];
}

export function subtopicTitle(moduleId: string, subtopic: string): string {
  return content.moduleById[moduleId]?.subtopics.find((x) => x.id === subtopic)?.title ?? subtopic;
}
