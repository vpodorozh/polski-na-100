import { describe, it, expect } from "vitest";
import { buildContent, isRenderable } from "../../src/content/index";
import { readJson } from "../helpers";

describe("content loader", () => {
  const mod = readJson<Record<string, any>>("tests/fixtures/content/modules/fixture-modul.json");
  const exam = readJson("tests/fixtures/content/exams/egzamin-testowy.json");
  const essay = readJson("tests/fixtures/content/wypracowanie.json");
  it("builds indices and drops malformed items instead of crashing", () => {
    const broken = { ...mod, exercises: [...mod.exercises, { id: "x", type: "single_choice", prompt: "?", subtopic: "s" }, null, { id: "y", type: "nieznany" }] };
    const c = buildContent({ "/m/modules/fixture-modul.json": broken, "/m/modules/zly.json": { kind: "exam" } }, { "/e/exams/egzamin-testowy.json": exam, "/e/exams/zly.json": {} }, { "/w.json": essay });
    expect(c.modules).toHaveLength(1);
    expect(c.pool).toHaveLength(13);
    expect(c.exams).toHaveLength(1);
    expect(c.reviewPool).toHaveLength(13 + 7);
    expect(c.profiles.balladyna.moduleId).toBe("fixture-modul");
    expect(c.exerciseById["fixture-modul-011-q2"].moduleId).toBe("fixture-modul");
    expect(c.essay?.topics).toHaveLength(3);
  });
  it("works with no content at all", () => {
    const c = buildContent({}, {}, {});
    expect(c.modules).toEqual([]);
    expect(c.essay).toBeUndefined();
  });
  it("isRenderable rejects flashcards inside reading and empty readings", () => {
    expect(isRenderable({ id: "a", type: "flashcard", prompt: "p", subtopic: "s", back: "b" }, true)).toBe(false);
    expect(isRenderable({ id: "a", type: "reading", prompt: "p", subtopic: "s", passage: { text: "t" }, questions: [] })).toBe(false);
  });
});
