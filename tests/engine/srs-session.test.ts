import { describe, it, expect } from "vitest";
import { review, isDue, intervalFor, strength, type ItemProgress } from "../../src/engine/srs";
import {
  composePractice, composeReview, composeMixed, orderUnits, roundRobin, unitSize, unitKeys, isUnseen,
  dueKeys, mistakeKeys, composeMistakes, subtopicStats, weakestSubtopics, moduleProgress, indexKeys, type PoolItem,
} from "../../src/engine/session";
import type { Exercise } from "../../src/content/schema";
import { mod } from "./fx";

describe("Leitner SRS", () => {
  const d = "2027-01-10";
  it("first attempt correct → box 3, due in 7 days; wrong → box 1 tomorrow", () => {
    expect(review(undefined, true, d)).toMatchObject({ box: 3, due: "2027-01-17", attempts: 1, correct: 1, lastCorrect: true });
    expect(review(undefined, false, d)).toMatchObject({ box: 1, due: "2027-01-11", attempts: 1, correct: 0, lastCorrect: false });
  });
  it("later: correct → box + 1 with intervals 1/3/7/14/30, wrong → box 1", () => {
    let p = review(undefined, false, d);
    p = review(p, true, d); expect(p).toMatchObject({ box: 2, due: "2027-01-13" });
    p = review(p, true, d); expect(p).toMatchObject({ box: 3, due: "2027-01-17" });
    p = review(p, true, d); expect(p).toMatchObject({ box: 4, due: "2027-01-24" });
    p = review(p, true, d); expect(p).toMatchObject({ box: 5, due: "2027-02-09" });
    p = review(p, true, d); expect(p).toMatchObject({ box: 5, due: "2027-02-09" });
    p = review(p, false, d); expect(p).toMatchObject({ box: 1, due: "2027-01-11", attempts: 7, correct: 5 });
  });
  it("caps intervals at 7 days in the last 14 days before the exam", () => {
    expect(intervalFor(5, "2027-04-26")).toBe(7);
    expect(intervalFor(5, "2027-04-25")).toBe(30);
    expect(intervalFor(2, "2027-05-01")).toBe(3);
    expect(review({ box: 4, due: "x", attempts: 1, correct: 1, lastAt: "x", lastCorrect: true }, true, "2027-05-01").due).toBe("2027-05-08");
  });
  it("isDue / strength", () => {
    const p = review(undefined, false, d);
    expect(isDue(p, "2027-01-10")).toBe(false);
    expect(isDue(p, "2027-01-11")).toBe(true);
    expect(isDue(undefined, d)).toBe(false);
    expect(strength(undefined)).toBe(0.5);
    expect(strength(review(undefined, true, d))).toBeGreaterThan(strength(p));
  });
});

const pool: PoolItem[] = mod.exercises.map((exercise) => ({ exercise, moduleId: "fixture-modul" }));
const other: PoolItem[] = mod.exercises.slice(0, 4).map((e) => ({ exercise: { ...e, id: `inny-${e.id}` } as Exercise, moduleId: "inny" }));
const P = (box: 1 | 2 | 3 | 4 | 5, due: string, lastCorrect = false, attempts = 1, correct = 0): ItemProgress =>
  ({ box, due, attempts, correct, lastAt: "2027-01-01", lastCorrect });

describe("practice session", () => {
  it("10 items, reading counted as its questions and never split, unseen first", () => {
    const s = composePractice(pool, {});
    const size = s.reduce((n, u) => n + unitSize(u), 0);
    expect(size).toBeLessThanOrEqual(10);
    expect(size).toBeGreaterThanOrEqual(8);
    expect(s.every((u) => isUnseen(u.exercise, {}))).toBe(true);
  });
  it("difficulty ramps and avoids consecutive same type", () => {
    const s = composePractice(pool, {}, { size: 13 });
    for (let i = 1; i < s.length; i++) expect(s[i].exercise.type).not.toBe(s[i - 1].exercise.type);
    expect(s[0].exercise.difficulty).toBe(1);
  });
  it("prefers unseen, then weakest", () => {
    const items: Record<string, ItemProgress> = {};
    for (const p of pool) for (const k of unitKeys(p)) items[k] = P(5, "2099-01-01", true, 3, 3);
    items["fixture-modul-002"] = P(1, "2027-01-01", false, 3, 0);
    delete items["fixture-modul-003"];
    const s = composePractice(pool, items, { size: 2 });
    expect(s.map((u) => u.exercise.id).sort()).toEqual(["fixture-modul-002", "fixture-modul-003"]);
  });
  it("filters by subtopic (incl. reading question subtopics) and lektura", () => {
    expect(composePractice(pool, {}, { subtopic: "fakt-i-opinia" }).map((u) => u.exercise.id)).toEqual(["fixture-modul-011"]);
    expect(composePractice(pool, {}, { lektura: "balladyna" }).map((u) => u.exercise.id)).toEqual(["fixture-modul-007"]);
  });
  it("orderUnits handles a single type", () => {
    const same = pool.filter((p) => p.exercise.type === "single_choice");
    expect(orderUnits([...same, ...same]).length).toBe(2);
    expect(roundRobin([1, 2, 3, 4], (n) => (n % 2 ? "a" : "b"))).toEqual([1, 2, 3, 4]);
  });
});

describe("review session", () => {
  const all = [...pool, ...other];
  it("returns due items only, wrong-last-time first, reading questions grouped with passage, interleaved modules", () => {
    const items: Record<string, ItemProgress> = {
      "fixture-modul-001": P(3, "2027-01-05", true),
      "fixture-modul-002": P(1, "2027-01-08", false),
      "fixture-modul-011-q3": P(1, "2027-01-02", false),
      "fixture-modul-011-q1": P(2, "2027-01-03", true),
      "inny-fixture-modul-001": P(1, "2027-01-04", false),
      "fixture-modul-003": P(4, "2027-02-01", false),
      "usuniete-id": P(1, "2027-01-01", false),
    };
    const today = "2027-01-10";
    expect(dueKeys(all, items, today).sort()).toEqual(["fixture-modul-001", "fixture-modul-002", "fixture-modul-011-q1", "fixture-modul-011-q3", "inny-fixture-modul-001"]);
    const s = composeReview(all, items, today);
    const reading = s.find((u) => u.exercise.type === "reading")!;
    expect(reading.questionIds).toEqual(["fixture-modul-011-q1", "fixture-modul-011-q3"]);
    expect(unitSize(reading)).toBe(2);
    expect(s[0].moduleId).toBe("fixture-modul");
    expect(s[1].moduleId).toBe("inny");
    expect(s.map((u) => u.exercise.id)).not.toContain("fixture-modul-003");
    expect(s.map((u) => u.exercise.id).at(-1)).toBe("fixture-modul-001");
  });
  it("caps at max", () => {
    const items: Record<string, ItemProgress> = {};
    for (const p of all) for (const k of unitKeys(p)) items[k] = P(1, "2027-01-01");
    expect(composeReview(all, items, "2027-01-10", 5).reduce((n, u) => n + unitSize(u), 0)).toBe(5);
    expect(indexKeys(all).size).toBe(15 + 4);
  });
  it("mistakes session: all items in box 1–2 (due or not), no cap, readings grouped", () => {
    const items: Record<string, ItemProgress> = {
      "fixture-modul-001": P(3, "2027-01-05", true),
      "fixture-modul-002": P(2, "2027-03-01", true),
      "fixture-modul-011-q3": P(1, "2027-01-11", false),
      "fixture-modul-011-q1": P(1, "2027-01-11", false),
      "inny-fixture-modul-001": P(1, "2027-01-04", false),
      "usuniete-id": P(1, "2027-01-01", false),
    };
    expect(mistakeKeys(all, items).sort()).toEqual(["fixture-modul-002", "fixture-modul-011-q1", "fixture-modul-011-q3", "inny-fixture-modul-001"]);
    const s = composeMistakes(all, items);
    expect(s.reduce((n, u) => n + unitSize(u), 0)).toBe(4);
    expect(s.find((u) => u.exercise.type === "reading")!.questionIds).toEqual(["fixture-modul-011-q1", "fixture-modul-011-q3"]);
    const many: Record<string, ItemProgress> = {};
    for (const p of all) for (const k of unitKeys(p)) many[k] = P(1, "2027-05-01");
    expect(composeMistakes(all, many).reduce((n, u) => n + unitSize(u), 0)).toBe(19);
    expect(composeMistakes(all, {})).toEqual([]);
  });
});

describe("stats and mixed training", () => {
  const items: Record<string, ItemProgress> = {
    "fixture-modul-001": P(1, "2027-01-01", false, 4, 0),
    "fixture-modul-002": P(3, "2027-01-01", true, 2, 2),
    "fixture-modul-011-q1": P(3, "2027-01-01", true, 1, 1),
    "fixture-modul-011-q2": P(1, "2027-01-01", false, 1, 0),
  };
  it("subtopic stats and weakest", () => {
    const st = subtopicStats(pool, items);
    const s1 = st.find((s) => s.subtopic === "zdania-wielokrotnie-zlozone")!;
    expect(s1).toMatchObject({ total: 1, seen: 1, mastered: 0, accuracy: 0 });
    const weak = weakestSubtopics(pool, items, 3, 1);
    expect(weak[0].accuracy).toBe(0);
    expect(weakestSubtopics(pool, items, 3, 5)).toEqual([]);
  });
  it("module progress counts reading questions", () => {
    expect(moduleProgress(pool, items)).toEqual({ total: 15, seen: 4, mastered: 2 });
  });
  it("mixed training: from started modules, ≤ 12 items, weak first", () => {
    const all = [...pool, ...other];
    let seed = 1;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const s = composeMixed(all, items, 12, rng);
    expect(s.every((u) => u.moduleId === "fixture-modul")).toBe(true);
    expect(s.reduce((n, u) => n + unitSize(u), 0)).toBeLessThanOrEqual(12);
    expect(s.map((u) => u.exercise.id)).toContain("fixture-modul-001");
    expect(composeMixed(all, {}, 5).length).toBeGreaterThan(0);
  });
});
