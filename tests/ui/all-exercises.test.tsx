// @vitest-environment jsdom
/**
 * Drives the real exercise UI for EVERY exercise of the real content (src/content/**: module exercises,
 * reading questions and mock-exam tasks): renders it, enters the stored correct answer through the DOM
 * and expects "Dobrze!", then (fresh render) enters a wrong answer and expects a non-correct verdict.
 */
import { describe, it, expect, afterEach, beforeAll, afterAll, vi } from "vitest";
import { render, fireEvent, cleanup, within } from "@testing-library/react";
import type { Exercise, SubExercise, Flashcard } from "../../src/content/schema";
import { content } from "../../src/content/index";
import { ExerciseCard } from "../../src/exercises/ExerciseCard";
import { ExerciseBody } from "../../src/exercises/ExerciseBody";
import { grade, type AnyAnswer } from "../../src/engine/grade";
import { parsePunctuation, parseFindError } from "../../src/engine/tokens";
import { t } from "../../src/i18n/pl";
import { plain } from "../../src/ui/RichText";

type Q = SubExercise | Flashcard;
const errors: string[] = [];
let spy: ReturnType<typeof vi.spyOn>;
beforeAll(() => {
  spy = vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { errors.push(a.map(String).join(" ")); });
});
afterAll(() => spy.mockRestore());
afterEach(() => cleanup());

const btn = (root: HTMLElement, name: string) => within(root).getByRole("button", { name });

function sel(el: Element, value: string) {
  fireEvent.change(el, { target: { value } });
}

/** Enter `mode` answer through the DOM of a rendered card. */
function enter(root: HTMLElement, ex: Q, mode: "right" | "wrong") {
  const right = mode === "right";
  switch (ex.type) {
    case "single_choice": {
      const pick = right ? ex.answer : ex.options.find((o) => o.id !== ex.answer)!.id;
      fireEvent.click(root.querySelector(`input[type=radio][value="${pick}"]`)!);
      return;
    }
    case "multiple_choice": {
      let ids = right ? ex.answer : ex.answer.slice(1);
      if (!right && ids.length === 0) ids = ex.options.filter((o) => !ex.answer.includes(o.id)).slice(0, 1).map((o) => o.id);
      const boxes = root.querySelectorAll<HTMLInputElement>(".choices input[type=checkbox]");
      ex.options.forEach((o, i) => { if (ids.includes(o.id)) fireEvent.click(boxes[i]); });
      return;
    }
    case "true_false": {
      const rows = root.querySelectorAll("tr.tf__row");
      ex.statements.forEach((s, i) => {
        const val = right || i > 0 ? s.answer : !s.answer;
        const radios = rows[i].querySelectorAll<HTMLInputElement>("input[type=radio]");
        fireEvent.click(radios[val ? 0 : 1]);
      });
      return;
    }
    case "matching": {
      const selects = root.querySelectorAll<HTMLSelectElement>(".matching__left select");
      const target: Record<string, string> = { ...ex.answer };
      if (!right) {
        const [a, b] = ex.left;
        if (b) [target[a.id], target[b.id]] = [target[b.id], target[a.id]];
        else target[a.id] = ex.right.find((r) => r.id !== target[a.id])!.id;
      }
      ex.left.forEach((l, i) => sel(selects[i], target[l.id]));
      return;
    }
    case "fill_blank":
      ex.blanks.forEach((b, i) => {
        const input = within(root).getByLabelText(new RegExp(`^${t.ex.gap(b.id)}( \\(|$)`)) as HTMLInputElement;
        fireEvent.change(input, { target: { value: right || i > 0 ? b.accepted[0] : "qqqxyz" } });
      });
      return;
    case "inline_choice":
      ex.gaps.forEach((g, i) => {
        const s = within(root).getByLabelText(t.ex.gap(g.id));
        sel(s, right || i > 0 ? g.answer : g.options.find((o) => o !== g.answer)!);
      });
      return;
    case "ordering": {
      if (!right) return; // the stored scrambled order differs from the answer (schema rule)
      for (let target = 0; target < ex.answer.length; target++) {
        const id = ex.answer[target];
        const text = ex.items.find((i) => i.id === id)!.text;
        for (;;) {
          const lis = [...root.querySelectorAll(".order__list > li")];
          const pos = lis.findIndex((li) => li.querySelector(".order__text")!.textContent === textOf(text));
          expect(pos, `ordering item ${id} not found`).toBeGreaterThanOrEqual(0);
          if (pos <= target) break;
          fireEvent.click(lis[pos].querySelectorAll("button")[0]);
        }
      }
      return;
    }
    case "find_error": {
      if (!right) return; // nothing clicked
      const tokens = parseFindError(ex.text);
      const buttons = root.querySelectorAll<HTMLButtonElement>(".tokens__text button");
      expect(buttons.length).toBe(tokens.length);
      tokens.forEach((tok) => { if (tok.isError) fireEvent.click(buttons[tok.index]); });
      return;
    }
    case "insert_punctuation": {
      const tokens = parsePunctuation(ex.text);
      const slotTokens = tokens.filter((tk, i) => tk.slot && tokens[i + 1]);
      const buttons = root.querySelectorAll<HTMLButtonElement>(".tokens__text button");
      expect(buttons.length).toBe(slotTokens.length);
      if (right) slotTokens.forEach((tk, i) => { if (tk.comma) fireEvent.click(buttons[i]); });
      else {
        const k = slotTokens.findIndex((tk) => !tk.comma);
        if (k >= 0) fireEvent.click(buttons[k]); // an extra comma (and all required ones missing)
      }
      return;
    }
    case "sentence_analysis": {
      let first = true;
      ex.segments.forEach((s) => {
        if (s.label === null) return;
        const lab = right || !first ? s.label : ex.labels.find((l) => l !== s.label)!;
        first = false;
        fireEvent.click(within(root).getByLabelText(`${t.ex.segmentLabel(s.text)}: ${lab}`, { exact: true, selector: "input" }));
      });
      return;
    }
    case "open_answer": {
      fireEvent.change(root.querySelector("textarea")!, { target: { value: "Moja odpowiedź na to pytanie." } });
      fireEvent.click(btn(root, t.ex.reveal));
      if (right) root.querySelectorAll<HTMLInputElement>(".rubric input[type=checkbox]").forEach((c) => fireEvent.click(c));
      return;
    }
    case "flashcard":
      fireEvent.click(btn(root, t.ex.flip));
      fireEvent.click(btn(root, right ? t.ex.know : t.ex.dontKnow));
      return;
  }
}

/** Text as rendered by renderInline (markup stripped). */
const textOf = (rich: string) => plain(rich);

function submit(root: HTMLElement, ex: Q) {
  if (ex.type === "flashcard") return;
  const label = ex.type === "open_answer" ? t.ex.rubricDone : t.ex.check;
  const b = btn(root, label) as HTMLButtonElement;
  expect(b.disabled, `${ex.id}: "${label}" disabled`).toBe(false);
  fireEvent.click(b);
}

function verdictOf(root: HTMLElement): string {
  return root.querySelector(".verdict")?.textContent ?? "";
}

/** Every leaf exercise of the real content with its origin. */
const leaves: { ex: Q; where: string; moduleId?: string }[] = [];
for (const p of content.pool) {
  if (p.exercise.type === "reading") for (const q of p.exercise.questions) leaves.push({ ex: q, where: `${p.moduleId} (czytanie ${p.exercise.id})`, moduleId: p.moduleId });
  else leaves.push({ ex: p.exercise as Q, where: p.moduleId, moduleId: p.moduleId });
}
for (const e of content.exams) for (const task of e.tasks) leaves.push({ ex: task.exercise, where: `${e.id} zad. ${task.number}` });

describe("all real exercises", () => {
  it("content is loaded (nothing dropped by the loader)", () => {
    expect(content.modules.length).toBe(13);
    expect(content.exams.length).toBe(3);
    expect(leaves.length).toBeGreaterThan(900);
  });

  it.each(leaves.map((l) => [l.ex.id, l] as const))("%s: correct answer → Dobrze!, wrong → not correct", (_id, { ex, moduleId }) => {
    errors.length = 0;
    const noop = () => {};
    // correct
    let r = render(<ExerciseCard exercise={ex} moduleId={moduleId} onChecked={noop} onNext={noop} />);
    enter(r.container, ex, "right");
    submit(r.container, ex);
    expect(verdictOf(r.container), `${ex.id} correct answer not accepted`).toContain(t.ex.correct);
    expect(r.container.querySelector(".feedback")).not.toBeNull();
    cleanup();
    // wrong
    r = render(<ExerciseCard exercise={ex} moduleId={moduleId} onChecked={noop} onNext={noop} />);
    enter(r.container, ex, "wrong");
    if (ex.type === "ordering" || ex.type === "find_error" || ex.type === "insert_punctuation" || ex.type === "open_answer" || ex.type === "flashcard" || hasWrongOption(ex)) {
      submit(r.container, ex);
      expect(verdictOf(r.container), `${ex.id} wrong answer accepted`).not.toContain(t.ex.correct);
    }
    expect(errors, `${ex.id} console errors`).toEqual([]);
  });

  it("exam tasks: the stored answer earns full points in exam mode body (no feedback shown)", () => {
    for (const e of content.exams) for (const task of e.tasks) {
      const r = render(<ExerciseBody ex={task.exercise} value={undefined} onChange={() => {}} exam />);
      expect(r.container.querySelector(".verdict")).toBeNull();
      expect(r.container.querySelector(".model")).toBeNull();
      cleanup();
      if (task.exercise.type !== "open_answer") {
        const res = grade(task.exercise, correctAnswer(task.exercise));
        expect(res.correct, `${e.id} ${task.number}`).toBe(true);
      }
    }
  });
});

function hasWrongOption(ex: Q): boolean {
  switch (ex.type) {
    case "single_choice": return ex.options.length > 1;
    case "multiple_choice": return true;
    case "true_false": return ex.statements.length > 0;
    case "matching": return ex.right.length > 1;
    case "fill_blank": return true;
    case "inline_choice": return ex.gaps[0].options.length > 1;
    case "sentence_analysis": return ex.labels.length > 1;
    default: return true;
  }
}

/** Correct answer in engine format (for exam tasks). */
function correctAnswer(ex: Exercise): AnyAnswer {
  switch (ex.type) {
    case "single_choice": return ex.answer;
    case "multiple_choice": return ex.answer;
    case "true_false": return ex.statements.map((s) => s.answer);
    case "matching": return ex.answer;
    case "fill_blank": return Object.fromEntries(ex.blanks.map((b) => [b.id, b.accepted[0]]));
    case "inline_choice": return Object.fromEntries(ex.gaps.map((g) => [g.id, g.answer]));
    case "ordering": return ex.answer;
    case "find_error": return parseFindError(ex.text).filter((x) => x.isError).map((x) => x.index);
    case "insert_punctuation": return parsePunctuation(ex.text).filter((x) => x.comma).map((x) => x.index);
    case "sentence_analysis": return ex.segments.map((s) => s.label);
    default: return undefined as never;
  }
}
