import { describe, it, expect } from "vitest";
import {
  scoreTask, scoreExam, languagePoints, spellingPoints, punctuationPoints, applyEssayRules, essayTotal, areaOf,
} from "../../src/engine/examScore";
import {
  emptyProgress, parseProgress, exportProgress, importProgress, recordAnswer, sendToReview, streak, daysToExam, STORAGE_KEY, migrate,
} from "../../src/engine/progress";
import { generatePlan, currentWeek, TRACK_A, TRACK_B } from "../../src/plan/generatePlan";
import { exam } from "./fx";

const task = (n: string) => exam.tasks.find((t) => t.number === n)!;

describe("exam scoring", () => {
  it("all-or-nothing", () => {
    expect(scoreTask(task("1"), [true, false])).toMatchObject({ points: 1, correct: true, area: "czytanie" });
    expect(scoreTask(task("1"), [true, true]).points).toBe(0);
  });
  it("proportional = floor(points × correct / total)", () => {
    expect(scoreTask(task("3"), { "1": "B", "2": "A", "3": "D" }).points).toBe(2);
    expect(scoreTask(task("3"), { "1": "B", "2": "A", "3": "C" }).points).toBe(1);
    expect(scoreTask(task("3"), { "1": "B", "2": "C", "3": "C" }).points).toBe(0);
    expect(scoreTask(task("5"), { "1": "czytając", "2": "x" }).points).toBe(1);
    expect(scoreTask({ ...task("3"), scoring: "all" }, { "1": "B", "2": "A", "3": "C" }).points).toBe(0);
  });
  it("open tasks: self grade clamped, or rubric ticks", () => {
    expect(scoreTask(task("7"), { text: "x", ticked: [0, 1] })).toMatchObject({ points: 2, selfGraded: true, area: "forma-uzytkowa" });
    expect(scoreTask(task("7"), undefined, 9).points).toBe(3);
    expect(scoreTask(task("7"), undefined, -1).points).toBe(0);
  });
  it("whole exam result", () => {
    const r = scoreExam(exam, {
      answers: { "egzamin-testowy-z01": [true, false], "egzamin-testowy-z02": "B", "egzamin-testowy-z04": [2, 7] },
      selfGrades: { "egzamin-testowy-z07": 3 },
      essayPoints: 15,
    });
    expect(r.part1Max).toBe(12);
    expect(r.tasks.find((t) => t.number === "4")!.points).toBe(1);
    expect(r.part1).toBe(1 + 1 + 1 + 3);
    expect(r.part2).toBe(15);
    expect(r.total).toBe(21);
    expect(r.percent).toBe(Math.round((100 * 21) / 32));
    expect(r.byArea.czytanie).toEqual({ points: 2, max: 4 });
    expect(r.wrongExerciseIds).toContain("egzamin-testowy-z03");
    expect(areaOf("cos-innego")).toBe("inne");
    expect(scoreExam(exam, { answers: {}, selfGrades: {} }).part2).toBe(0);
  });
});

describe("essay rules", () => {
  it("language table — all 15 cells", () => {
    const cols = [0, 5, 8, 11, 14];
    expect(cols.map((e) => languagePoints("szeroki", e))).toEqual([4, 3, 2, 1, 0]);
    expect(cols.map((e) => languagePoints("zadowalajacy", e))).toEqual([3, 2, 1, 0, 0]);
    expect(cols.map((e) => languagePoints("waski", e))).toEqual([2, 1, 0, 0, 0]);
    expect([4, 7, 10, 13].map((e) => languagePoints("szeroki", e))).toEqual([4, 3, 2, 1]);
  });
  it("spelling / punctuation thresholds", () => {
    expect([0, 1, 2, 3, 4].map(spellingPoints)).toEqual([2, 2, 1, 1, 0]);
    expect([9, 10].map(punctuationPoints)).toEqual([1, 0]);
  });
  const full = { realizacjaTematu: 2, elementy: 5, kompetencjeLiterackie: 2, kompozycja: 2, styl: 2, jezyk: 4, ortografia: 2, interpunkcja: 1 };
  it("≤ 180 words → criteria 4–8 = 0", () => {
    expect(applyEssayRules(full, { words: 250 }).total).toBe(20);
    const r = applyEssayRules(full, { words: 180 });
    expect(r.total).toBe(9);
    expect(r.notes[0]).toMatch(/180/);
    expect(applyEssayRules(full, { words: 181 }).total).toBe(20);
  });
  it("criterion 1 = 0 → total 0; missing set book → 0; clamps values", () => {
    expect(applyEssayRules({ ...full, realizacjaTematu: 0 }, { words: 300 }).total).toBe(0);
    expect(applyEssayRules(full, { words: 300, missingSetBook: true }).total).toBe(0);
    expect(applyEssayRules({ ...full, jezyk: 9, styl: -3 }, { words: 300 }).scores).toMatchObject({ jezyk: 4, styl: 0 });
    expect(essayTotal(full)).toBe(20);
  });
});

describe("progress store", () => {
  const today = "2026-11-29";
  it("empty progress defaults start to 2026-11-30", () => {
    expect(emptyProgress(today).startedOn).toBe("2026-11-30");
    expect(emptyProgress("2027-01-03").startedOn).toBe("2027-01-03");
    expect(STORAGE_KEY).toBe("polish-exam/v1");
  });
  it("corrupted storage falls back to empty state with a notice", () => {
    expect(parseProgress("{nie json", today)).toMatchObject({ notice: "corrupted" });
    expect(parseProgress("[]", today).notice).toBe("corrupted");
    expect(parseProgress(JSON.stringify({ version: 7 }), today).notice).toBe("corrupted");
    expect(parseProgress(null, today).notice).toBeUndefined();
    expect(() => migrate({ version: 2 })).toThrow();
  });
  it("sanitizes partial/invalid data and ignores bad items", () => {
    const { progress } = parseProgress(JSON.stringify({
      version: 1, startedOn: "zła", settings: { sessionSize: "x", theme: "dark" },
      items: { a: { box: 9, due: "2027-01-01" }, b: { box: 2, due: "2027-01-01", attempts: 2, correct: 1, lastCorrect: true } },
      studyDays: ["2027-01-02", "2027-01-01", "2027-01-01", 5], exams: [{ examId: "e", startedAt: "t" }, 3], essays: [{ id: "x", topicId: "t" }],
      planRebuiltOn: "2027-01-05",
    }), today);
    expect(progress.startedOn).toBe("2026-11-30");
    expect(progress.settings).toEqual({ sessionSize: 10, theme: "dark" });
    expect(Object.keys(progress.items)).toEqual(["b"]);
    expect(progress.items.b.lastAt).toBe("2027-01-01");
    expect(progress.studyDays).toEqual(["2027-01-01", "2027-01-02"]);
    expect(progress.exams).toHaveLength(1);
    expect(progress.exams[0].timed).toBe(true);
    expect(progress.essays[0].text).toBe("");
    expect(progress.planRebuiltOn).toBe("2027-01-05");
  });
  it("export → import round-trip", () => {
    let p = emptyProgress(today);
    p = recordAnswer(p, "x-001", true, "2026-12-01");
    p = recordAnswer(p, "x-002", false, "2026-12-01");
    p = { ...p, theoryRead: ["t1"], planTicks: ["w1"], settings: { sessionSize: 20, theme: "light" } };
    const back = importProgress(exportProgress(p), today);
    expect(back.ok).toBe(true);
    if (back.ok) expect(back.progress).toEqual(p);
    expect(importProgress("nope", today).ok).toBe(false);
    expect(importProgress(JSON.stringify({ hello: 1 }), today).ok).toBe(false);
  });
  it("recordAnswer updates SRS and study days; sendToReview puts items in box 1", () => {
    let p = recordAnswer(emptyProgress(today), "a", true, "2026-12-01");
    p = recordAnswer(p, "a", true, "2026-12-01");
    expect(p.items.a.box).toBe(4);
    expect(p.studyDays).toEqual(["2026-12-01"]);
    p = sendToReview(p, ["a", "z"], "2026-12-02");
    expect(p.items.a).toMatchObject({ box: 1, due: "2026-12-03", attempts: 3 });
    expect(p.items.z.correct).toBe(0);
  });
  it("streak and countdown", () => {
    expect(streak(["2027-01-01", "2027-01-02", "2027-01-03"], "2027-01-03")).toBe(3);
    expect(streak(["2027-01-01", "2027-01-02"], "2027-01-03")).toBe(2);
    expect(streak(["2027-01-01"], "2027-01-03")).toBe(0);
    expect(daysToExam("2026-11-29")).toBe(162);
    expect(daysToExam("2027-06-01")).toBe(0);
  });
});

describe("study plan", () => {
  const weeks = generatePlan({ start: "2026-11-30" });
  const items = weeks.flatMap((w) => w.items);
  it("23 weeks ending before 10 May 2027", () => {
    expect(weeks).toHaveLength(23);
    expect(weeks[0].start).toBe("2026-11-30");
    expect(weeks.at(-1)!.end).toBe("2027-05-09");
    expect(weeks.filter((w) => w.phase === 3)).toHaveLength(6);
    expect(weeks.filter((w) => w.phase === 1)).toHaveLength(8);
  });
  it("contains all 13 modules, 3 mock exams in weeks 13, 20, 22, weekly essays from week 3", () => {
    const mods = new Set(items.filter((i) => i.kind === "module").map((i) => i.moduleId));
    expect(mods.size).toBe(13);
    expect([...TRACK_A, ...TRACK_B].every((m) => mods.has(m))).toBe(true);
    const ex = weeks.filter((w) => w.items.some((i) => i.kind === "exam")).map((w) => w.index);
    expect(ex).toEqual([13, 20, 22]);
    for (const w of weeks.filter((w) => w.index >= 3 && w.phase < 3)) {
      expect(w.items.some((i) => i.kind === "essay" || i.kind === "essay-plan")).toBe(true);
    }
    expect(weeks[0].items.map((i) => i.moduleId)).toEqual(["ortografia-interpunkcja", "lektury-dramat"]);
    expect(items.filter((i) => i.kind === "final")).toHaveLength(1);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
  });
  it("Christmas weeks (21 Dec – 3 Jan) are lighter: one module track, no language module, no exam", () => {
    const light = weeks.filter((w) => w.light);
    expect(light.map((w) => w.start)).toEqual(["2026-12-21", "2026-12-28"]);
    for (const w of light) {
      const mods = w.items.filter((i) => i.kind === "module");
      expect(mods).toHaveLength(1);
      expect(TRACK_A).not.toContain(mods[0].moduleId);
      expect(w.items.some((i) => i.kind === "exam")).toBe(false);
      expect(w.items.some((i) => i.kind === "holiday")).toBe(true);
      expect(w.items.some((i) => i.kind === "essay-plan")).toBe(true);
    }
    for (const w of weeks.filter((w) => !w.light && w.phase < 3)) {
      expect(w.items.filter((i) => i.kind === "module")).toHaveLength(2);
    }
    // the light weeks hold fewer items than the surrounding normal weeks
    const load = (i: number) => weeks[i - 1].items.filter((x) => x.kind === "module").length;
    expect(load(4) + load(5)).toBeLessThan(load(3) + load(6));
    // a plan with no Christmas inside has no light week
    expect(generatePlan({ start: "2027-02-15" }).some((w) => w.light)).toBe(false);
    // a plan started mid-break keeps all modules
    const xmas = generatePlan({ start: "2026-12-23" });
    expect(new Set(xmas.flatMap((w) => w.items).filter((i) => i.kind === "module").map((i) => i.moduleId)).size).toBe(13);
    expect(xmas.at(-1)!.end).toBe("2027-05-09");
  });
  it("recalculation from a later date skips done modules/exams and still ends on time", () => {
    const re = generatePlan({ start: "2027-02-15", skipModules: ["ortografia-interpunkcja", "lektury-dramat"], skipExams: ["egzamin-probny-1"] });
    expect(re.at(-1)!.end).toBe("2027-05-09");
    const ri = re.flatMap((w) => w.items);
    expect(ri.some((i) => i.moduleId === "ortografia-interpunkcja")).toBe(false);
    expect(ri.filter((i) => i.kind === "exam").map((i) => i.examId)).toEqual(["egzamin-probny-2", "egzamin-probny-3"]);
    expect(new Set(ri.filter((i) => i.kind === "module").map((i) => i.moduleId)).size).toBe(11);
    expect(currentWeek(re, "2027-02-16")!.index).toBe(1);
    expect(currentWeek(re, "2026-01-01")).toBeUndefined();
    expect(generatePlan({ start: "2027-05-01" }).length).toBe(2);
  });
});
