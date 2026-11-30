/** Session composer: unseen first, then weakest; interleaving; difficulty ramp. PLAN.md §3.2–3.3. */
import type { Exercise } from "../content/schema";
import { strength, type ItemProgress } from "./srs";
import { progressKeys } from "./grade";

export interface PoolItem { exercise: Exercise; moduleId: string }
export interface SessionUnit extends PoolItem {
  /** reading in review: only these questions (always shown with the passage) */
  questionIds?: string[];
}

type Items = Record<string, ItemProgress>;

export function unitSize(u: SessionUnit): number {
  if (u.exercise.type !== "reading") return 1;
  return u.questionIds?.length ?? u.exercise.questions.length;
}

export function unitKeys(u: SessionUnit): string[] {
  return u.questionIds ?? progressKeys(u.exercise);
}

export function isUnseen(e: Exercise, items: Items): boolean {
  return progressKeys(e).every((k) => !items[k]);
}

function unitStrength(e: Exercise, items: Items): number {
  return Math.min(...progressKeys(e).map((k) => strength(items[k])));
}

function subtopicsOf(e: Exercise): string[] {
  return e.type === "reading" ? [e.subtopic, ...e.questions.map((q) => q.subtopic)] : [e.subtopic];
}

/** Take units while respecting the size limit; a reading set is never split. */
function take(units: SessionUnit[], size: number): SessionUnit[] {
  const out: SessionUnit[] = [];
  let n = 0;
  for (const u of units) {
    if (n >= size) break;
    const s = unitSize(u);
    if (n + s > size && n > 0) continue;
    out.push(u);
    n += s;
  }
  return out;
}

/** Round-robin across groups, each group in its own order. */
export function roundRobin<T>(list: T[], groupOf: (t: T) => string): T[] {
  const groups = new Map<string, T[]>();
  for (const t of list) {
    const g = groupOf(t);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(t);
  }
  const queues = [...groups.values()];
  const out: T[] = [];
  while (queues.some((q) => q.length)) for (const q of queues) if (q.length) out.push(q.shift()!);
  return out;
}

/**
 * Final ordering: difficulty ramps 1 → 3; no two consecutive items of the same type (and preferably
 * of the same subtopic) when avoidable.
 */
export function orderUnits(units: SessionUnit[]): SessionUnit[] {
  const rest = [...units].sort((a, b) => a.exercise.difficulty - b.exercise.difficulty);
  const out: SessionUnit[] = [];
  while (rest.length) {
    const prev = out[out.length - 1];
    let idx = 0;
    if (prev) {
      const t = prev.exercise.type;
      const s = prev.exercise.subtopic;
      const best = rest.findIndex((u) => u.exercise.type !== t && u.exercise.subtopic !== s);
      const ok = rest.findIndex((u) => u.exercise.type !== t);
      idx = best >= 0 && best <= 2 ? best : ok >= 0 ? ok : 0;
    }
    out.push(rest.splice(idx, 1)[0]);
  }
  return out;
}

export interface PracticeOptions {
  size?: number;
  subtopic?: string;
  lektura?: string;
}

/** Module / subtopic / lektura practice session (10 items by default). */
export function composePractice(pool: PoolItem[], items: Items, opts: PracticeOptions = {}): SessionUnit[] {
  const size = opts.size ?? 10;
  let list = pool;
  if (opts.subtopic) list = list.filter((p) => subtopicsOf(p.exercise).includes(opts.subtopic!));
  if (opts.lektura) list = list.filter((p) => p.exercise.lektury?.includes(opts.lektura as never) || p.exercise.subtopic === opts.lektura);
  const unseen = list.filter((p) => isUnseen(p.exercise, items));
  const byDiff = [...unseen].sort((a, b) => a.exercise.difficulty - b.exercise.difficulty);
  const unseenRR = roundRobin(byDiff, (p) => p.exercise.subtopic);
  const seen = list
    .filter((p) => !isUnseen(p.exercise, items))
    .sort((a, b) => unitStrength(a.exercise, items) - unitStrength(b.exercise, items));
  return orderUnits(take([...unseenRR, ...seen], size));
}

/** Map of progress key → its unit source (exercise, and question for reading). */
export function indexKeys(pool: PoolItem[]): Map<string, { item: PoolItem; questionId?: string }> {
  const m = new Map<string, { item: PoolItem; questionId?: string }>();
  for (const p of pool) {
    if (p.exercise.type === "reading") for (const q of p.exercise.questions) m.set(q.id, { item: p, questionId: q.id });
    else m.set(p.exercise.id, { item: p });
  }
  return m;
}

/** Keys that are due today and resolvable in the pool. */
export function dueKeys(pool: PoolItem[], items: Items, today: string): string[] {
  const idx = indexKeys(pool);
  return Object.entries(items).filter(([k, v]) => v.due <= today && idx.has(k)).map(([k]) => k);
}

/** Review session: all due items, max 20, wrong-last-time first, interleaved across modules. */
export function composeReview(pool: PoolItem[], items: Items, today: string, max = 20): SessionUnit[] {
  const keys = dueKeys(pool, items, today).sort((a, b) => {
    const pa = items[a], pb = items[b];
    if (pa.lastCorrect !== pb.lastCorrect) return pa.lastCorrect ? 1 : -1;
    return pa.due < pb.due ? -1 : pa.due > pb.due ? 1 : 0;
  });
  return unitsForKeys(pool, keys, max);
}

/** Keys shown in "Moje błędy": items currently in box 1–2 that exist in the pool. */
export function mistakeKeys(pool: PoolItem[], items: Items): string[] {
  const idx = indexKeys(pool);
  return Object.entries(items)
    .filter(([k, v]) => v.box <= 2 && idx.has(k))
    .sort(([, a], [, b]) => a.box - b.box || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
    .map(([k]) => k);
}

/** "Ćwicz moje błędy": a session from all items currently in box 1–2, interleaved across modules. */
export function composeMistakes(pool: PoolItem[], items: Items): SessionUnit[] {
  return unitsForKeys(pool, mistakeKeys(pool, items), Infinity);
}

/** Builds session units for the given progress keys (reading questions grouped under their passage). */
function unitsForKeys(pool: PoolItem[], keys: string[], max: number): SessionUnit[] {
  const idx = indexKeys(pool);
  const units: SessionUnit[] = [];
  const readingUnits = new Map<string, SessionUnit>();
  let count = 0;
  for (const k of keys) {
    if (count >= max) break;
    const ref = idx.get(k)!;
    if (ref.questionId) {
      const existing = readingUnits.get(ref.item.exercise.id);
      if (existing) { existing.questionIds!.push(k); count++; continue; }
      const u: SessionUnit = { ...ref.item, questionIds: [k] };
      readingUnits.set(ref.item.exercise.id, u);
      units.push(u);
    } else units.push({ ...ref.item });
    count++;
  }
  // keep reading questions in passage order
  for (const u of readingUnits.values()) {
    if (u.exercise.type === "reading") {
      const order = u.exercise.questions.map((q) => q.id);
      u.questionIds!.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
  }
  return roundRobin(units, (u) => u.moduleId);
}

export interface SubtopicStat {
  key: string;           // moduleId/subtopic
  moduleId: string;
  subtopic: string;
  total: number;         // progress keys
  seen: number;
  mastered: number;      // box ≥ 3
  attempts: number;
  correct: number;
  accuracy: number;      // 0..1 (seen only)
}

export function subtopicStats(pool: PoolItem[], items: Items): SubtopicStat[] {
  const map = new Map<string, SubtopicStat>();
  const add = (moduleId: string, subtopic: string, key: string) => {
    const k = `${moduleId}/${subtopic}`;
    let s = map.get(k);
    if (!s) { s = { key: k, moduleId, subtopic, total: 0, seen: 0, mastered: 0, attempts: 0, correct: 0, accuracy: 0 }; map.set(k, s); }
    s.total++;
    const p = items[key];
    if (p) {
      s.seen++;
      if (p.box >= 3) s.mastered++;
      s.attempts += p.attempts;
      s.correct += p.correct;
    }
  };
  for (const p of pool) {
    if (p.exercise.type === "reading") for (const q of p.exercise.questions) add(p.moduleId, q.subtopic, q.id);
    else add(p.moduleId, p.exercise.subtopic, p.exercise.id);
  }
  for (const s of map.values()) s.accuracy = s.attempts ? s.correct / s.attempts : 0;
  return [...map.values()];
}

/** Weakest subtopics among those already practised (at least `minSeen` items answered). */
export function weakestSubtopics(pool: PoolItem[], items: Items, n = 3, minSeen = 2): SubtopicStat[] {
  return subtopicStats(pool, items)
    .filter((s) => s.seen >= minSeen)
    .sort((a, b) => a.accuracy - b.accuracy || a.mastered / a.total - b.mastered / b.total)
    .slice(0, n);
}

export function moduleProgress(pool: PoolItem[], items: Items): { total: number; seen: number; mastered: number } {
  let total = 0, seen = 0, mastered = 0;
  for (const p of pool) for (const k of progressKeys(p.exercise)) {
    total++;
    const it = items[k];
    if (it) { seen++; if (it.box >= 3) mastered++; }
  }
  return { total, seen, mastered };
}

/** Mixed training: interleaved items from started modules, weighted towards weak subtopics. */
export function composeMixed(pool: PoolItem[], items: Items, size = 12, rng: () => number = Math.random): SessionUnit[] {
  const started = new Set(pool.filter((p) => !isUnseen(p.exercise, items)).map((p) => p.moduleId));
  const list = started.size ? pool.filter((p) => started.has(p.moduleId)) : pool;
  const stats = new Map(subtopicStats(list, items).map((s) => [s.key, s]));
  const scored = list.map((p) => {
    const s = stats.get(`${p.moduleId}/${p.exercise.subtopic}`);
    const weakness = s && s.seen ? 1 - s.accuracy : 0.5;
    const own = isUnseen(p.exercise, items) ? 0.4 : 1 - unitStrength(p.exercise, items);
    return { p, score: weakness * 1.5 + own + rng() * 0.6 };
  }).sort((a, b) => b.score - a.score);
  const perSub = new Map<string, number>();
  const chosen: SessionUnit[] = [];
  let n = 0;
  for (const { p } of scored) {
    if (n >= size) break;
    const key = `${p.moduleId}/${p.exercise.subtopic}`;
    if ((perSub.get(key) ?? 0) >= 3) continue;
    const s = p.exercise.type === "reading" ? p.exercise.questions.length : 1;
    if (n + s > size && n > 0) continue;
    perSub.set(key, (perSub.get(key) ?? 0) + 1);
    chosen.push({ ...p });
    n += s;
  }
  return orderUnits(chosen);
}
