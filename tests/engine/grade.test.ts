import { describe, it, expect } from "vitest";
import { grade, isAnswered, progressKeys, openMaxPoints } from "../../src/engine/grade";
import { ex } from "./fx";

describe("grade per type", () => {
  it("single_choice", () => {
    const e = ex("single_choice");
    expect(grade(e, "D").correct).toBe(true);
    expect(grade(e, "C")).toMatchObject({ correct: false, points: 0, maxPoints: 1, totalItems: 1 });
    expect(grade(e, undefined).correct).toBe(false);
  });
  it("multiple_choice requires the exact set", () => {
    const e = ex("multiple_choice");
    expect(grade(e, ["A", "C"]).correct).toBe(true);
    expect(grade(e, ["C", "A"]).correct).toBe(true);
    expect(grade(e, ["A"]).correct).toBe(false);
    expect(grade(e, ["A", "C", "E"]).correct).toBe(false);
    expect(grade(e, ["A", "C", "E"]).items.find((i) => i.key === "E")!.correct).toBe(false);
  });
  it("true_false per statement", () => {
    const e = ex("true_false");
    expect(grade(e, [true, false]).correct).toBe(true);
    const r = grade(e, [true, true]);
    expect(r).toMatchObject({ correct: false, correctItems: 1, totalItems: 2 });
    expect(grade(e, [true, null]).correct).toBe(false);
  });
  it("matching", () => {
    const e = ex("matching");
    expect(grade(e, { "1": "D", "2": "E", "3": "B", "4": "A" }).correct).toBe(true);
    expect(grade(e, { "1": "D", "2": "E", "3": "B", "4": "C" })).toMatchObject({ correct: false, correctItems: 3, totalItems: 4 });
  });
  it("fill_blank: case-insensitive, whitespace tolerant, diacritics strict, 'almost'", () => {
    const e = ex("fill_blank");
    expect(grade(e, { "1": " wróciwszy ", "2": "Czytający." }).correct).toBe(true);
    const r = grade(e, { "1": "wrociwszy", "2": "czytający" });
    expect(r.correct).toBe(false);
    expect(r.items[0].verdict).toBe("almost");
    expect(r.correctItems).toBe(1);
    expect(grade({ ...e, caseSensitive: true }, { "1": "wróciwszy", "2": "czytający" }).items[0].correct).toBe(false);
  });
  it("inline_choice", () => {
    const e = ex("inline_choice");
    expect(grade(e, { "1": "Naprawdę", "2": "od razu", "3": "poszedłbym" }).correct).toBe(true);
    expect(grade(e, { "1": "Naprawdę", "2": "odrazu", "3": "poszedłbym" }).correctItems).toBe(2);
  });
  it("ordering", () => {
    const e = ex("ordering");
    expect(grade(e, ["c", "e", "a", "d", "b"]).correct).toBe(true);
    expect(grade(e, ["a", "b", "c", "d", "e"]).correct).toBe(false);
    expect(grade(e, undefined).correct).toBe(false);
  });
  it("find_error: exact set of tokens", () => {
    const e = ex("find_error");
    // tokens: 0 Bohaterowie, 1 „Kamieni na Szaniec”, 2 napewno, ... 'wziąść' index
    const t = [1, 2, 10];
    expect(grade(e, t).correct).toBe(true);
    expect(grade(e, [1, 2]).correct).toBe(false);
    expect(grade(e, [1, 2, 10, 0]).correct).toBe(false);
    expect(grade(e, []).correct).toBe(false);
  });
  it("insert_punctuation: exact set of slots", () => {
    const e = ex("insert_punctuation");
    // Kupując0 bilet1 przez2 internet3{,} możesz4 zaoszczędzić5 czas6{,} który7 ... jednak{,}
    const ok = [3, 6, 14];
    expect(grade(e, ok).correct).toBe(true);
    expect(grade(e, [3, 6]).correct).toBe(false);
    expect(grade(e, [3, 6, 14, 1]).correct).toBe(false);
  });
  it("sentence_analysis", () => {
    const e = ex("sentence_analysis");
    expect(grade(e, ["podmiot", "przydawka", "orzeczenie", "dopełnienie"]).correct).toBe(true);
    expect(grade(e, ["podmiot", "dopełnienie", "orzeczenie", "dopełnienie"]).correctItems).toBe(3);
    const withNull = { ...e, segments: [...e.segments, { text: "x", label: null }] };
    expect(grade(withNull, ["podmiot", "przydawka", "orzeczenie", "dopełnienie"]).totalItems).toBe(4);
  });
  it("open_answer: ≥ 75% ticked points is correct", () => {
    const e = ex("open_answer");
    expect(openMaxPoints(e)).toBe(3);
    expect(grade(e, { text: "x", ticked: [0, 1, 2] })).toMatchObject({ correct: true, points: 3 });
    expect(grade(e, { text: "x", ticked: [0, 1] })).toMatchObject({ correct: false, points: 2 });
    const four = { ...e, rubric: [...e.rubric, { text: "x", points: 1 }] };
    expect(grade(four, { text: "x", ticked: [0, 1, 2] }).correct).toBe(true);
    expect(grade(e, undefined).points).toBe(0);
  });
  it("flashcard", () => {
    const e = ex("flashcard");
    expect(grade(e, { known: true }).correct).toBe(true);
    expect(grade(e, { known: false }).correct).toBe(false);
  });
  it("reading aggregates questions", () => {
    const e = ex("reading");
    const a = {
      "fixture-modul-011-q1": [false, true],
      "fixture-modul-011-q2": { text: "x", ticked: [0] },
      "fixture-modul-011-q3": "B",
    };
    const r = grade(e, a);
    expect(r.correct).toBe(true);
    expect(r.questions!["fixture-modul-011-q3"].correct).toBe(true);
    expect(grade(e, { ...a, "fixture-modul-011-q3": "A" })).toMatchObject({ correct: false, correctItems: 2, totalItems: 3 });
    expect(progressKeys(e)).toEqual(["fixture-modul-011-q1", "fixture-modul-011-q2", "fixture-modul-011-q3"]);
    expect(progressKeys(ex("single_choice"))).toEqual(["fixture-modul-001"]);
  });
});

describe("isAnswered", () => {
  it("per type", () => {
    expect(isAnswered(ex("single_choice"), undefined)).toBe(false);
    expect(isAnswered(ex("single_choice"), "A")).toBe(true);
    expect(isAnswered(ex("multiple_choice"), [])).toBe(false);
    expect(isAnswered(ex("multiple_choice"), ["A"])).toBe(true);
    expect(isAnswered(ex("true_false"), [true])).toBe(false);
    expect(isAnswered(ex("true_false"), [true, false])).toBe(true);
    expect(isAnswered(ex("matching"), { "1": "A" })).toBe(false);
    expect(isAnswered(ex("matching"), { "1": "A", "2": "B", "3": "C", "4": "D" })).toBe(true);
    expect(isAnswered(ex("fill_blank"), { "1": " " })).toBe(false);
    expect(isAnswered(ex("fill_blank"), { "1": "x" })).toBe(true);
    expect(isAnswered(ex("inline_choice"), { "1": "a" })).toBe(false);
    expect(isAnswered(ex("ordering"), undefined)).toBe(true);
    expect(isAnswered(ex("find_error"), [])).toBe(true);
    expect(isAnswered(ex("insert_punctuation"), undefined)).toBe(true);
    expect(isAnswered(ex("sentence_analysis"), ["podmiot"])).toBe(false);
    expect(isAnswered(ex("sentence_analysis"), ["a", "b", "c", "d"])).toBe(true);
    expect(isAnswered(ex("open_answer"), { text: "", ticked: [] })).toBe(false);
    expect(isAnswered(ex("open_answer"), { text: "abc", ticked: [] })).toBe(true);
    expect(isAnswered(ex("flashcard"), { known: false })).toBe(true);
    expect(isAnswered(ex("reading"), {})).toBe(false);
  });
});
