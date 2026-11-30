import { describe, it, expect } from "vitest";
import type { EssayTopic } from "../../src/content/schema";
import { assessmentScores, assessmentTotal } from "../../src/features/SelfAssessment";

const topic = { id: "t", form: "rozprawka", prompt: "p", requirements: ["a", "b", "c"], lekturaRule: "wybrana-obowiazkowa", needsSecondWork: false, motifs: [], suggestedLektury: [], planHints: [], difficulty: 2 } as EssayTopic;
const words = (n: number) => Array.from({ length: n }, () => "wyraz").join(" ");
const full = { req0: 1, req1: 1, req2: 1, elementy: 5, kompetencjeLiterackie: 2, kompozycja: 2, styl: 2, langRange: 0, langErrors: 0, spellErrors: 0, punctErrors: 0 };

describe("essay self-assessment", () => {
  it("criterion 1 follows the ticked requirements; a hand-picked level can only lower it", () => {
    expect(assessmentScores(topic, full).realizacjaTematu).toBe(2);
    expect(assessmentScores(topic, { ...full, req2: 0 }).realizacjaTematu).toBe(1);
    expect(assessmentScores(topic, { ...full, req1: 0, req2: 0 }).realizacjaTematu).toBe(0);
    expect(assessmentScores(topic, { ...full, realizacjaTematu: 1 }).realizacjaTematu).toBe(1);
    expect(assessmentScores(topic, { ...full, realizacjaTematu: 0 }).realizacjaTematu).toBe(0);
    expect(assessmentScores(topic, { ...full, req2: 0, realizacjaTematu: 2 }).realizacjaTematu).toBe(1);
  });
  it("total = sum of criteria; ≤ 180 words zeroes 4–8; criterion 1 = 0 zeroes everything; no set book zeroes everything", () => {
    expect(assessmentTotal(topic, words(250), full).total).toBe(20);
    expect(assessmentTotal(topic, words(180), full).total).toBe(9);
    expect(assessmentTotal(topic, words(181), full).total).toBe(20);
    expect(assessmentTotal(topic, words(250), { ...full, realizacjaTematu: 0 }).total).toBe(0);
    expect(assessmentTotal(topic, words(250), { ...full, hasSetBook: 0 }).total).toBe(0);
  });
});
