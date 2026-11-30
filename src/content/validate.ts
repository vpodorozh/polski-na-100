/**
 * Content validator — CONTENT_SCHEMA.md §8.
 * Pure: validateAll(files) → Issue[]. No Node or browser APIs.
 *
 * Severity:
 *  - "error"   = the file breaks the contract (structure, types, enums, ids, references, answer logic, text rules).
 *  - "warning" = quota / count / length / mix targets (PLAN.md §5, schema §8.5) — partial files may have them.
 */
import {
  EXERCISE_TYPES, LEKTURA_IDS, MOTIF_IDS, PARAGRAPH_ROLES, ESSAY_SCORE_MAX,
  type ExerciseType,
} from "./schema";
import { MODULE_SPEC_BY_ID, type ModuleSpec } from "./specs";
import { normalizeAnswer } from "../engine/normalize";
import { countWords, countLines } from "../engine/words";
import { gapIds, ERROR_MARKER_RE, parsePunctuation } from "../engine/tokens";

export type Severity = "error" | "warning";

export interface Issue {
  severity: Severity;
  file: string;
  itemId?: string;
  field?: string;
  message: string;
}

export interface ContentInput {
  /** path used for messages and for detecting the expected kind, e.g. "src/content/modules/skladnia.json" */
  path: string;
  /** parsed JSON (or a parse error message) */
  data?: unknown;
  parseError?: string;
}

export function formatIssue(i: Issue): string {
  const sev = i.severity === "error" ? "BŁĄD " : "UWAGA";
  const where = [i.itemId ? `[${i.itemId}]` : "", i.field ?? ""].filter(Boolean).join(" ");
  return `${sev} ${i.file}${where ? "  " + where : ""}: ${i.message}`;
}

// ---------------------------------------------------------------- helpers

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LEKTURY = new Set<string>(LEKTURA_IDS);
const MOTIFS = new Set<string>(MOTIF_IDS);
const ROLES = new Set<string>(PARAGRAPH_ROLES);
const TYPES = new Set<string>(EXERCISE_TYPES);

class Reporter {
  issues: Issue[] = [];
  constructor(public file: string) {}
  error(itemId: string | undefined, field: string | undefined, message: string) {
    this.issues.push({ severity: "error", file: this.file, itemId, field, message });
  }
  warn(itemId: string | undefined, field: string | undefined, message: string) {
    this.issues.push({ severity: "warning", file: this.file, itemId, field, message });
  }
}

interface Loc { r: Reporter; item?: string; }
const join = (base: string, f: string | number) =>
  typeof f === "number" ? `${base}[${f}]` : base ? `${base}.${f}` : f;

function checkKeys(loc: Loc, obj: Obj, field: string, required: string[], optional: string[]) {
  for (const k of required) {
    if (!(k in obj) || obj[k] === undefined) loc.r.error(loc.item, join(field, k), "brak wymaganego pola");
  }
  const allowed = new Set([...required, ...optional]);
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) loc.r.error(loc.item, join(field, k), `nieznane pole „${k}” (dozwolone: ${[...allowed].join(", ")})`);
    else if (obj[k] === null) loc.r.error(loc.item, join(field, k), "wartość null jest niedozwolona");
  }
}

function str(loc: Loc, v: unknown, field: string): v is string {
  if (typeof v !== "string") {
    if (v !== undefined) loc.r.error(loc.item, field, `oczekiwano tekstu, jest ${typeName(v)}`);
    return false;
  }
  return true;
}

function typeName(v: unknown) {
  return v === null ? "null" : Array.isArray(v) ? "tablica" : typeof v;
}

function arr(loc: Loc, v: unknown, field: string): v is unknown[] {
  if (!Array.isArray(v)) {
    if (v !== undefined) loc.r.error(loc.item, field, `oczekiwano tablicy, jest ${typeName(v)}`);
    return false;
  }
  return true;
}

function intIn(loc: Loc, v: unknown, field: string, min: number, max: number) {
  if (v === undefined) return;
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    loc.r.error(loc.item, field, `oczekiwano liczby całkowitej ${min}–${max}, jest ${JSON.stringify(v)}`);
  }
}

function enumVal(loc: Loc, v: unknown, field: string, allowed: readonly string[] | Set<string>) {
  if (v === undefined) return;
  const set = allowed instanceof Set ? allowed : new Set(allowed);
  if (typeof v !== "string" || !set.has(v)) {
    const list = [...set];
    loc.r.error(loc.item, field, `niedozwolona wartość ${JSON.stringify(v)}${list.length <= 12 ? ` (dozwolone: ${list.join(", ")})` : ""}`);
  }
}

function countRange(loc: Loc, n: number, field: string, min: number, max: number, sev: Severity, what = "elementów") {
  if (n < min || n > max) {
    const msg = `liczba ${what}: ${n}, wymagane ${min === max ? min : `${min}–${max}`}`;
    if (sev === "error") loc.r.error(loc.item, field, msg); else loc.r.warn(loc.item, field, msg);
  }
}

// ---------------------------------------------------------------- text rules (§2, §8.3)

type TextKind = "plain" | "rich" | "block";
interface TextOpts { gaps?: boolean; errorMarkers?: boolean; commaMarkers?: boolean; allowEmpty?: boolean }

function text(loc: Loc, v: unknown, field: string, kind: TextKind, opts: TextOpts = {}) {
  if (v === undefined) return;
  if (!str(loc, v, field)) return;
  const e = (m: string) => loc.r.error(loc.item, field, m);
  if (!opts.allowEmpty && v.trim() === "") { e("pusty tekst"); return; }
  if (/<[A-Za-z/!]/.test(v)) e("znacznik HTML jest niedozwolony");
  if (/https?:\/\/|www\./i.test(v)) e("linki/URL są niedozwolone");
  if (v.includes('"')) e("prosty cudzysłów \" jest niedozwolony – użyj „…”");
  if (/ - /.test(v)) e("„ - ” (spacja-łącznik-spacja) – użyj półpauzy „ – ” (U+2013)");
  if (v.includes("`")) e("grawis (backtick) jest niedozwolony");
  if (/\p{Extended_Pictographic}/u.test(v.replace(/[©®™]/g, ""))) e("emoji są niedozwolone");
  if (v.includes("***")) e("zagnieżdżone wyróżnienie *** jest niedozwolone");
  if (v.includes("...")) loc.r.warn(loc.item, field, "użyj wielokropka „…” (U+2026) zamiast trzech kropek");

  if (kind === "plain") {
    if (v.includes("**") || v.includes("__")) e("PlainText nie może zawierać znaczników ** ani __ (pole wyświetlane dosłownie)");
  } else {
    const bold = v.split("**").length - 1;
    if (bold % 2 !== 0) e("niezamknięte pogrubienie ** (nieparzysta liczba)");
    const under = v.split("__").length - 1;
    if (under % 2 !== 0) e("niezamknięte podkreślenie __ (nieparzysta liczba)");
    const singles = v.replace(/\*\*/g, "").split("*").length - 1;
    if (singles % 2 !== 0) e("niezamknięta kursywa * (nieparzysta liczba pojedynczych gwiazdek)");
    if (kind === "rich" && /(^|\n)## /.test(v)) loc.r.warn(loc.item, field, "nagłówek „## ” działa tylko w polach RichBlock");
  }

  if (opts.gaps) {
    const rest = v.replace(/\{\{\d+\}\}/g, "");
    if (rest.includes("{{") || rest.includes("}}")) e("błędny znacznik luki – dozwolone tylko {{1}}, {{2}}, …");
  } else if (v.includes("{{") || v.includes("}}")) e("sekwencje {{ }} są zarezerwowane dla luk w fill_blank / inline_choice");
  if (opts.errorMarkers) {
    const rest = v.replace(ERROR_MARKER_RE, "");
    if (rest.includes("[[") || rest.includes("]]")) e("błędny znacznik błędu – wymagany format [[błędnie|poprawnie]] z jednym |");
  } else if (v.includes("[[") || v.includes("]]")) e("sekwencje [[ ]] są zarezerwowane dla find_error");
  if (!opts.commaMarkers && v.includes("{,}")) e("sekwencja {,} jest zarezerwowana dla insert_punctuation");
}

function textArray(loc: Loc, v: unknown, field: string, kind: TextKind, min: number, max: number, sev: Severity) {
  if (v === undefined) return;
  if (!arr(loc, v, field)) return;
  countRange(loc, v.length, field, min, max, sev);
  v.forEach((s, i) => text(loc, s, join(field, i), kind));
}

function idFormat(loc: Loc, v: unknown, field: string, re?: RegExp, expected?: string): v is string {
  if (!str(loc, v, field)) return false;
  if (!ID_RE.test(v)) { loc.r.error(loc.item, field, `identyfikator „${v}” musi pasować do ^[a-z0-9]+(-[a-z0-9]+)*$`); return false; }
  if (re && !re.test(v)) { loc.r.error(loc.item, field, `identyfikator „${v}” ma zły format – oczekiwano ${expected}`); return false; }
  return true;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------------------------------------------------------------- shared pieces

function validateStimulus(loc: Loc, v: unknown, field: string) {
  if (v === undefined) return;
  if (!isObj(v)) { loc.r.error(loc.item, field, "oczekiwano obiektu"); return; }
  checkKeys(loc, v, field, ["kind", "text"], ["title", "source"]);
  enumVal(loc, v.kind, join(field, "kind"), ["tekst", "wiersz", "cytat", "opis_obrazu", "haslo_slownikowe"]);
  text(loc, v.title, join(field, "title"), "plain");
  text(loc, v.text, join(field, "text"), "rich");
  text(loc, v.source, join(field, "source"), "plain");
}

function validatePassage(loc: Loc, v: unknown, field: string, mode: "reading" | "exam", examId?: string, index?: number) {
  if (!isObj(v)) { loc.r.error(loc.item, field, "oczekiwano obiektu passage"); return; }
  checkKeys(loc, v, field, mode === "exam" ? ["id", "kind", "title", "text"] : ["kind", "title", "text"],
    ["author", "source", "numberParagraphs", "footnotes", ...(mode === "reading" ? [] : [])]);
  if (mode === "reading" && "id" in v) loc.r.error(loc.item, join(field, "id"), "passage w ćwiczeniu reading nie ma pola id");
  if (mode === "exam" && examId !== undefined) {
    idFormat(loc, v.id, join(field, "id"), new RegExp(`^${escapeRe(examId)}-tekst-\\d+$`), `${examId}-tekst-${(index ?? 0) + 1}`);
  }
  enumVal(loc, v.kind, join(field, "kind"), ["epika", "poezja", "dramat", "nieliteracki"]);
  text(loc, v.title, join(field, "title"), "plain");
  text(loc, v.author, join(field, "author"), "plain");
  text(loc, v.source, join(field, "source"), "plain");
  text(loc, v.text, join(field, "text"), "rich");
  if (v.numberParagraphs !== undefined && typeof v.numberParagraphs !== "boolean") loc.r.error(loc.item, join(field, "numberParagraphs"), "oczekiwano true/false");
  if (v.footnotes !== undefined) textArray(loc, v.footnotes, join(field, "footnotes"), "rich", 1, 20, "error");
  if (typeof v.text === "string" && mode === "reading") {
    if (v.kind === "poezja") {
      const lines = countLines(v.text);
      if (lines < 8 || lines > 40) loc.r.error(loc.item, join(field, "text"), `wiersz ma ${lines} wersów, wymagane 8–40`);
    } else {
      const w = countWords(v.text);
      if (w < 150 || w > 450) loc.r.error(loc.item, join(field, "text"), `tekst ma ${w} wyrazów, wymagane 150–450`);
    }
  }
}

// ---------------------------------------------------------------- exercises

export interface ExerciseContext {
  mode: "module" | "reading" | "exam";
  /** id regex for this exercise */
  idRe: RegExp;
  idHint: string;
  /** allowed subtopic ids (module) – undefined = any kebab-case label */
  subtopics?: Set<string>;
  /** exam: subtopic prefix rule */
  examSubtopics?: boolean;
  /** collects every id for global uniqueness */
  ids: { id: string; field: string; item?: string }[];
}

const BASE_REQUIRED = ["id", "type", "subtopic", "prompt", "explanation", "difficulty", "tags"];
const BASE_OPTIONAL = ["stimulus", "hint", "lektury", "points", "source"];

const TYPE_FIELDS: Record<ExerciseType, { req: string[]; opt: string[] }> = {
  single_choice: { req: ["options", "answer"], opt: [] },
  multiple_choice: { req: ["options", "answer"], opt: [] },
  true_false: { req: ["statements"], opt: [] },
  matching: { req: ["left", "right", "answer"], opt: ["leftTitle", "rightTitle"] },
  fill_blank: { req: ["text", "blanks"], opt: ["caseSensitive"] },
  inline_choice: { req: ["text", "gaps"], opt: [] },
  ordering: { req: ["items", "answer"], opt: [] },
  find_error: { req: ["text"], opt: ["showErrorCount"] },
  insert_punctuation: { req: ["text"], opt: [] },
  sentence_analysis: { req: ["labels", "segments"], opt: [] },
  reading: { req: ["passage", "questions"], opt: [] },
  open_answer: { req: ["modelAnswer", "rubric"], opt: ["altAnswers", "minWords"] },
  flashcard: { req: ["back"], opt: [] },
};

const EXAM_SUBTOPIC_RE = /^((czytanie|lektura|jezyk|tworzenie)-[a-z0-9]+(-[a-z0-9]+)*|forma-uzytkowa)$/;

/** Validates one exercise object. Returns its id (or undefined). */
export function validateExercise(r: Reporter, ex: unknown, field: string, ctx: ExerciseContext): string | undefined {
  if (!isObj(ex)) { r.error(undefined, field, "oczekiwano obiektu ćwiczenia"); return undefined; }
  const id = typeof ex.id === "string" ? ex.id : undefined;
  const loc: Loc = { r, item: id ?? field };
  const type = ex.type;
  if (typeof type !== "string" || !TYPES.has(type)) {
    if (idFormat(loc, ex.id, "id", ctx.idRe, ctx.idHint)) ctx.ids.push({ id: ex.id as string, field: "id", item: id });
    loc.r.error(loc.item, "type", `nieznany typ ćwiczenia ${JSON.stringify(type)} (dozwolone: ${EXERCISE_TYPES.join(", ")})`);
    return id;
  }
  const t = type as ExerciseType;
  if (ctx.mode !== "module" && (t === "reading" || t === "flashcard")) {
    loc.r.error(loc.item, "type", `typ „${t}” jest niedozwolony ${ctx.mode === "exam" ? "w zadaniu egzaminacyjnym" : "jako pytanie w reading"}`);
  }
  const isFlash = t === "flashcard";
  const required = BASE_REQUIRED.filter((k) => !(isFlash && k === "explanation"));
  const optional = BASE_OPTIONAL.filter((k) => !(isFlash && k === "points") && !(t === "open_answer" && k === "points") && !(t === "reading" && k === "points"));
  checkKeys(loc, ex, "", [...required, ...TYPE_FIELDS[t].req], [...optional, ...TYPE_FIELDS[t].opt]);

  if (idFormat(loc, ex.id, "id", ctx.idRe, ctx.idHint)) ctx.ids.push({ id: ex.id as string, field: "id", item: id });

  // subtopic
  if (str(loc, ex.subtopic, "subtopic")) {
    if (ctx.subtopics && !ctx.subtopics.has(ex.subtopic)) {
      loc.r.error(loc.item, "subtopic", `„${ex.subtopic}” nie występuje w subtopics modułu`);
    } else if (ctx.examSubtopics && !EXAM_SUBTOPIC_RE.test(ex.subtopic)) {
      loc.r.error(loc.item, "subtopic", `w egzaminie subtopic musi zaczynać się od czytanie-, lektura-, jezyk-, tworzenie- albo być „forma-uzytkowa”; jest „${ex.subtopic}”`);
    } else if (!ID_RE.test(ex.subtopic)) {
      loc.r.error(loc.item, "subtopic", "subtopic musi być w formacie kebab-case");
    }
  }
  text(loc, ex.prompt, "prompt", "rich");
  validateStimulus(loc, ex.stimulus, "stimulus");
  if (!isFlash) {
    text(loc, ex.explanation, "explanation", "rich");
    if (typeof ex.explanation === "string" && ex.explanation.trim().length < 60) {
      loc.r.error(loc.item, "explanation", `wyjaśnienie ma ${ex.explanation.trim().length} znaków, wymagane ≥ 60`);
    }
  }
  text(loc, ex.hint, "hint", "rich");
  if (ex.difficulty !== undefined && ex.difficulty !== 1 && ex.difficulty !== 2 && ex.difficulty !== 3) {
    loc.r.error(loc.item, "difficulty", `oczekiwano 1, 2 lub 3, jest ${JSON.stringify(ex.difficulty)}`);
  }
  if (arr(loc, ex.tags, "tags")) {
    countRange(loc, ex.tags.length, "tags", 1, 5, "error", "tagów");
    ex.tags.forEach((tag, i) => {
      if (typeof tag !== "string" || !ID_RE.test(tag)) loc.r.error(loc.item, `tags[${i}]`, `tag ${JSON.stringify(tag)} musi być w formacie kebab-case`);
    });
  }
  if (ex.lektury !== undefined && arr(loc, ex.lektury, "lektury")) {
    if (ex.lektury.length === 0) loc.r.error(loc.item, "lektury", "pusta tablica – pomiń pole albo podaj lektury");
    ex.lektury.forEach((l, i) => enumVal(loc, l, `lektury[${i}]`, LEKTURY));
  }
  if (ex.points !== undefined) intIn(loc, ex.points, "points", 1, 4);
  text(loc, ex.source, "source", "plain");

  switch (t) {
    case "single_choice": vSingle(loc, ex); break;
    case "multiple_choice": vMultiple(loc, ex); break;
    case "true_false": vTrueFalse(loc, ex); break;
    case "matching": vMatching(loc, ex); break;
    case "fill_blank": vFillBlank(loc, ex); break;
    case "inline_choice": vInlineChoice(loc, ex); break;
    case "ordering": vOrdering(loc, ex); break;
    case "find_error": vFindError(loc, ex); break;
    case "insert_punctuation": vInsertPunctuation(loc, ex); break;
    case "sentence_analysis": vSentenceAnalysis(loc, ex); break;
    case "reading": vReading(loc, ex, ctx); break;
    case "open_answer": vOpenAnswer(loc, ex); break;
    case "flashcard": vFlashcard(loc, ex); break;
  }
  return id;
}

function letterIds(n: number) {
  return Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
}

function vOptions(loc: Loc, v: unknown, min: number, max: number): string[] {
  if (!arr(loc, v, "options")) return [];
  countRange(loc, v.length, "options", min, max, "error", "opcji");
  const expected = letterIds(v.length);
  const texts = new Set<string>();
  v.forEach((o, i) => {
    const f = `options[${i}]`;
    if (!isObj(o)) { loc.r.error(loc.item, f, "oczekiwano obiektu { id, text }"); return; }
    checkKeys(loc, o, f, ["id", "text"], []);
    if (o.id !== expected[i]) loc.r.error(loc.item, join(f, "id"), `oczekiwano id „${expected[i]}” (kolejne litery A, B, C…), jest ${JSON.stringify(o.id)}`);
    text(loc, o.text, join(f, "text"), "rich");
    if (typeof o.text === "string") {
      if (texts.has(o.text.trim())) loc.r.error(loc.item, join(f, "text"), "powtórzona treść opcji");
      texts.add(o.text.trim());
    }
  });
  return v.filter(isObj).map((o) => String(o.id));
}

function vSingle(loc: Loc, ex: Obj) {
  const ids = vOptions(loc, ex.options, 3, 5);
  if (str(loc, ex.answer, "answer") && !ids.includes(ex.answer)) loc.r.error(loc.item, "answer", `„${ex.answer}” nie jest id żadnej opcji (${ids.join(", ")})`);
}

function vMultiple(loc: Loc, ex: Obj) {
  const ids = vOptions(loc, ex.options, 4, 6);
  if (!arr(loc, ex.answer, "answer")) return;
  const a = ex.answer;
  if (a.length < 2 || a.length >= ids.length) loc.r.error(loc.item, "answer", `wymagane co najmniej 2 i mniej niż wszystkie (${ids.length}) poprawne odpowiedzi, jest ${a.length}`);
  a.forEach((x, i) => { if (typeof x !== "string" || !ids.includes(x)) loc.r.error(loc.item, `answer[${i}]`, `${JSON.stringify(x)} nie jest id opcji`); });
  if (new Set(a).size !== a.length) loc.r.error(loc.item, "answer", "powtórzone id w odpowiedzi");
  const sorted = [...a].map(String).sort();
  if (sorted.some((x, i) => x !== a[i])) loc.r.error(loc.item, "answer", `odpowiedzi muszą być w kolejności alfabetycznej: ${JSON.stringify(sorted)}`);
}

function vTrueFalse(loc: Loc, ex: Obj) {
  if (!arr(loc, ex.statements, "statements")) return;
  countRange(loc, ex.statements.length, "statements", 2, 4, "error", "stwierdzeń");
  ex.statements.forEach((s, i) => {
    const f = `statements[${i}]`;
    if (!isObj(s)) { loc.r.error(loc.item, f, "oczekiwano obiektu { text, answer }"); return; }
    checkKeys(loc, s, f, ["text", "answer"], []);
    text(loc, s.text, join(f, "text"), "rich");
    if (s.answer !== undefined && typeof s.answer !== "boolean") loc.r.error(loc.item, join(f, "answer"), "oczekiwano true albo false");
  });
}

function vSideList(loc: Loc, v: unknown, field: string, idsExpected: (n: number) => string[]): string[] {
  if (!arr(loc, v, field)) return [];
  const exp = idsExpected(v.length);
  v.forEach((o, i) => {
    const f = `${field}[${i}]`;
    if (!isObj(o)) { loc.r.error(loc.item, f, "oczekiwano obiektu { id, text }"); return; }
    checkKeys(loc, o, f, ["id", "text"], []);
    if (o.id !== exp[i]) loc.r.error(loc.item, join(f, "id"), `oczekiwano id „${exp[i]}”, jest ${JSON.stringify(o.id)}`);
    text(loc, o.text, join(f, "text"), "rich");
  });
  return v.filter(isObj).map((o) => String(o.id));
}

function vMatching(loc: Loc, ex: Obj) {
  text(loc, ex.leftTitle, "leftTitle", "plain");
  text(loc, ex.rightTitle, "rightTitle", "plain");
  const left = vSideList(loc, ex.left, "left", (n) => Array.from({ length: n }, (_, i) => String(i + 1)));
  const right = vSideList(loc, ex.right, "right", letterIds);
  countRange(loc, left.length, "left", 3, 6, "error");
  if (right.length < left.length || right.length > left.length + 2) {
    loc.r.error(loc.item, "right", `right musi mieć od ${left.length} do ${left.length + 2} elementów, ma ${right.length}`);
  }
  if (!isObj(ex.answer)) { if (ex.answer !== undefined) loc.r.error(loc.item, "answer", "oczekiwano obiektu { \"1\": \"B\", … }"); return; }
  const keys = Object.keys(ex.answer);
  const missing = left.filter((l) => !keys.includes(l));
  const extra = keys.filter((k) => !left.includes(k));
  if (missing.length) loc.r.error(loc.item, "answer", `brak przyporządkowania dla: ${missing.join(", ")}`);
  if (extra.length) loc.r.error(loc.item, "answer", `klucze spoza left: ${extra.join(", ")}`);
  const vals = Object.values(ex.answer);
  vals.forEach((v, i) => { if (typeof v !== "string" || !right.includes(v)) loc.r.error(loc.item, `answer.${keys[i]}`, `${JSON.stringify(v)} nie jest id z right`); });
  if (new Set(vals).size !== vals.length) loc.r.error(loc.item, "answer", "każdy element right może być użyty najwyżej raz");
  if (left.length > 0 && left.every((l, i) => ex.answer && (ex.answer as Obj)[l] === letterIds(left.length)[i])) {
    loc.r.error(loc.item, "answer", "przyporządkowanie nie może być w kolejności 1→A, 2→B, 3→C… – przemieszaj right");
  }
}

function checkMarkers(loc: Loc, textV: unknown, list: unknown[], listField: string) {
  if (typeof textV !== "string") return;
  const ids = gapIds(textV);
  const expected = ids.map((_, i) => String(i + 1));
  if (ids.length === 0) loc.r.error(loc.item, "text", "brak znaczników luk {{1}}, {{2}}, …");
  if (ids.some((id, i) => id !== expected[i])) loc.r.error(loc.item, "text", `luki muszą być numerowane od 1 w kolejności czytania, każda raz; są: ${ids.join(", ")}`);
  const listIds = list.filter(isObj).map((b) => b.id);
  const sortedListIds = [...listIds].map(String).sort((a, b) => Number(a) - Number(b));
  const sortedIds = [...ids].sort((a, b) => Number(a) - Number(b));
  if (JSON.stringify(sortedListIds) !== JSON.stringify(sortedIds)) {
    loc.r.error(loc.item, listField, `id w ${listField} (${listIds.join(", ")}) nie odpowiadają lukom w tekście (${ids.join(", ")})`);
  }
}

function vFillBlank(loc: Loc, ex: Obj) {
  text(loc, ex.text, "text", "rich", { gaps: true });
  if (ex.caseSensitive !== undefined && typeof ex.caseSensitive !== "boolean") loc.r.error(loc.item, "caseSensitive", "oczekiwano true/false");
  if (!arr(loc, ex.blanks, "blanks")) return;
  checkMarkers(loc, ex.text, ex.blanks, "blanks");
  ex.blanks.forEach((b, i) => {
    const f = `blanks[${i}]`;
    if (!isObj(b)) { loc.r.error(loc.item, f, "oczekiwano obiektu"); return; }
    checkKeys(loc, b, f, ["id", "accepted"], ["placeholder"]);
    str(loc, b.id, join(f, "id"));
    text(loc, b.placeholder, join(f, "placeholder"), "plain");
    if (!arr(loc, b.accepted, join(f, "accepted"))) return;
    countRange(loc, b.accepted.length, join(f, "accepted"), 1, 8, "error", "akceptowanych odpowiedzi");
    const seen = new Set<string>();
    b.accepted.forEach((a, j) => {
      text(loc, a, `${f}.accepted[${j}]`, "plain");
      if (typeof a === "string") {
        const n = normalizeAnswer(a, ex.caseSensitive === true);
        if (seen.has(n)) loc.r.error(loc.item, `${f}.accepted[${j}]`, `„${a}” po normalizacji powtarza wcześniejszą odpowiedź (wielkość liter/spacje/kropka nie mają znaczenia)`);
        seen.add(n);
      }
    });
  });
}

function vInlineChoice(loc: Loc, ex: Obj) {
  text(loc, ex.text, "text", "rich", { gaps: true });
  if (!arr(loc, ex.gaps, "gaps")) return;
  checkMarkers(loc, ex.text, ex.gaps, "gaps");
  ex.gaps.forEach((g, i) => {
    const f = `gaps[${i}]`;
    if (!isObj(g)) { loc.r.error(loc.item, f, "oczekiwano obiektu"); return; }
    checkKeys(loc, g, f, ["id", "options", "answer"], []);
    str(loc, g.id, join(f, "id"));
    if (!arr(loc, g.options, join(f, "options"))) return;
    countRange(loc, g.options.length, join(f, "options"), 2, 4, "error", "opcji");
    g.options.forEach((o, j) => text(loc, o, `${f}.options[${j}]`, "plain"));
    if (new Set(g.options).size !== g.options.length) loc.r.error(loc.item, join(f, "options"), "opcje muszą być różne");
    if (str(loc, g.answer, join(f, "answer")) && !g.options.includes(g.answer)) {
      loc.r.error(loc.item, join(f, "answer"), `„${g.answer}” nie jest dokładnie równe żadnej opcji`);
    }
  });
}

function vOrdering(loc: Loc, ex: Obj) {
  const ids = vSideList(loc, ex.items, "items", (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i)));
  countRange(loc, ids.length, "items", 4, 7, "error");
  if (!arr(loc, ex.answer, "answer")) return;
  const a = ex.answer.map(String);
  if (a.length !== ids.length || [...a].sort().join() !== [...ids].sort().join()) {
    loc.r.error(loc.item, "answer", `answer musi być permutacją wszystkich id (${ids.join(", ")})`);
  } else if (a.join() === ids.join()) {
    loc.r.error(loc.item, "answer", "kolejność items musi różnić się od poprawnej kolejności (przemieszaj items)");
  }
}

function vFindError(loc: Loc, ex: Obj) {
  text(loc, ex.text, "text", "rich", { errorMarkers: true });
  if (ex.showErrorCount !== undefined && typeof ex.showErrorCount !== "boolean") loc.r.error(loc.item, "showErrorCount", "oczekiwano true/false");
  if (typeof ex.text !== "string") return;
  const t = ex.text;
  const markers = [...t.matchAll(ERROR_MARKER_RE)];
  if (markers.length < 1 || markers.length > 5) loc.r.error(loc.item, "text", `liczba znaczników [[błędnie|poprawnie]]: ${markers.length}, wymagane 1–5`);
  for (const m of markers) {
    const [whole, wrong, right] = m;
    const start = m.index ?? 0;
    const end = start + whole.length;
    if (!wrong.trim() || !right.trim()) loc.r.error(loc.item, "text", `znacznik ${whole}: obie strony muszą być niepuste`);
    if (wrong === right) loc.r.error(loc.item, "text", `znacznik ${whole}: wersja błędna i poprawna są identyczne`);
    if (/[*_]/.test(wrong + right)) loc.r.error(loc.item, "text", `znacznik ${whole}: bez znaczników formatowania w środku`);
    const before = t.slice(0, start);
    if ((before.split("**").length - 1) % 2 === 1 || (before.replace(/\*\*/g, "").split("*").length - 1) % 2 === 1 || (before.split("__").length - 1) % 2 === 1) {
      loc.r.error(loc.item, "text", `znacznik ${whole} nie może stać wewnątrz wyróżnienia */**/__`);
    }
    const prev = t[start - 1];
    const next = t[end];
    if ((prev && /[\p{L}\p{N}]/u.test(prev)) || (next && /[\p{L}\p{N}]/u.test(next))) {
      loc.r.error(loc.item, "text", `znacznik ${whole} musi obejmować całe wyrazy`);
    }
  }
}

function vInsertPunctuation(loc: Loc, ex: Obj) {
  text(loc, ex.text, "text", "plain", { commaMarkers: true });
  if (typeof ex.text !== "string") return;
  const t = ex.text;
  if (/[*_]/.test(t)) loc.r.error(loc.item, "text", "insert_punctuation nie może zawierać znaczników formatowania (* _)");
  const n = t.split("{,}").length - 1;
  if (n < 1 || n > 5) loc.r.error(loc.item, "text", `liczba znaczników {,}: ${n}, wymagane 1–5`);
  const re = /\{,\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const prev = t[m.index - 1];
    const next = t[m.index + 3];
    if (!prev || !/[\p{L}\p{N}]/u.test(prev)) loc.r.error(loc.item, "text", `{,} na pozycji ${m.index} musi stać bezpośrednio po literze/cyfrze`);
    if (next !== " ") loc.r.error(loc.item, "text", `po {,} na pozycji ${m.index} musi być spacja`);
  }
  const tokens = parsePunctuation(t);
  const slots = tokens.filter((x) => x.slot).length;
  if (slots < 3 * n) loc.r.error(loc.item, "text", `za mało pustych miejsc: ${slots} miejsc na ${n} przecinków (wymagane ≥ ${3 * n}) – wydłuż tekst`);
}

function vSentenceAnalysis(loc: Loc, ex: Obj) {
  let labels: string[] = [];
  if (arr(loc, ex.labels, "labels")) {
    countRange(loc, ex.labels.length, "labels", 3, 8, "error", "etykiet");
    ex.labels.forEach((l, i) => text(loc, l, `labels[${i}]`, "plain"));
    labels = ex.labels.map(String);
    if (new Set(labels).size !== labels.length) loc.r.error(loc.item, "labels", "etykiety muszą być różne");
  }
  if (!arr(loc, ex.segments, "segments")) return;
  countRange(loc, ex.segments.length, "segments", 2, 12, "error", "segmentów");
  let labelled = 0;
  ex.segments.forEach((s, i) => {
    const f = `segments[${i}]`;
    if (!isObj(s)) { loc.r.error(loc.item, f, "oczekiwano obiektu { text, label }"); return; }
    for (const k of Object.keys(s)) if (k !== "text" && k !== "label") loc.r.error(loc.item, join(f, k), `nieznane pole „${k}”`);
    if (!("label" in s)) loc.r.error(loc.item, join(f, "label"), "brak pola label (użyj null dla segmentu bez pytania)");
    if (!("text" in s)) loc.r.error(loc.item, join(f, "text"), "brak wymaganego pola");
    text(loc, s.text, join(f, "text"), "plain");
    if (s.label !== null && s.label !== undefined) {
      labelled++;
      if (typeof s.label !== "string" || !labels.includes(s.label)) loc.r.error(loc.item, join(f, "label"), `etykieta ${JSON.stringify(s.label)} nie występuje w labels`);
    }
  });
  if (labelled < 2) loc.r.error(loc.item, "segments", "co najmniej 2 segmenty muszą mieć etykietę (label ≠ null)");
}

function vReading(loc: Loc, ex: Obj, ctx: ExerciseContext) {
  validatePassage(loc, ex.passage, "passage", "reading");
  if (!arr(loc, ex.questions, "questions")) return;
  countRange(loc, ex.questions.length, "questions", 3, 7, "error", "pytań");
  const parentId = typeof ex.id === "string" ? ex.id : "x";
  let open = 0;
  let maxDiff = 0;
  ex.questions.forEach((q, i) => {
    validateExercise(loc.r, q, `${loc.item}.questions[${i}]`, {
      ...ctx, mode: "reading",
      idRe: new RegExp(`^${escapeRe(parentId)}-q\\d+$`), idHint: `${parentId}-q${i + 1}`,
    });
    if (isObj(q)) {
      if (q.type === "open_answer") open++;
      if (typeof q.difficulty === "number") maxDiff = Math.max(maxDiff, q.difficulty);
    }
  });
  if (open < 1) loc.r.error(loc.item, "questions", "reading musi zawierać co najmniej jedno pytanie open_answer");
  if (maxDiff && ex.difficulty !== maxDiff) loc.r.error(loc.item, "difficulty", `trudność zestawu musi równać się najwyższej trudności pytań (${maxDiff})`);
}

function vOpenAnswer(loc: Loc, ex: Obj) {
  text(loc, ex.modelAnswer, "modelAnswer", "block");
  if (ex.altAnswers !== undefined) textArray(loc, ex.altAnswers, "altAnswers", "rich", 0, 3, "error");
  if (ex.minWords !== undefined) intIn(loc, ex.minWords, "minWords", 1, 500);
  if (!arr(loc, ex.rubric, "rubric")) return;
  countRange(loc, ex.rubric.length, "rubric", 1, 5, "error", "linii kryteriów");
  let sum = 0;
  ex.rubric.forEach((l, i) => {
    const f = `rubric[${i}]`;
    if (!isObj(l)) { loc.r.error(loc.item, f, "oczekiwano obiektu { text, points }"); return; }
    checkKeys(loc, l, f, ["text", "points"], []);
    text(loc, l.text, join(f, "text"), "rich");
    intIn(loc, l.points, join(f, "points"), 1, 2);
    if (typeof l.points === "number") sum += l.points;
  });
  if (sum < 1 || sum > 4) loc.r.error(loc.item, "rubric", `suma punktów rubryki: ${sum}, wymagane 1–4`);
}

function vFlashcard(loc: Loc, ex: Obj) {
  text(loc, ex.back, "back", "block");
  if (typeof ex.back === "string" && countWords(ex.back) > 60) loc.r.warn(loc.item, "back", `tył fiszki ma ${countWords(ex.back)} wyrazów (zalecane ≤ 60)`);
}

/** Sum of rubric points of an open_answer object (0 if malformed). */
function rubricSum(ex: Obj): number {
  return Array.isArray(ex.rubric) ? ex.rubric.reduce((s: number, l) => s + (isObj(l) && typeof l.points === "number" ? l.points : 0), 0) : 0;
}

// ---------------------------------------------------------------- lektura profile

function validateProfile(r: Reporter, p: unknown, field: string, seen: { id: string; field: string; item?: string }[]) {
  if (!isObj(p)) { r.error(undefined, field, "oczekiwano obiektu LekturaProfile"); return; }
  const loc: Loc = { r, item: typeof p.id === "string" ? `lektura:${p.id}` : field };
  checkKeys(loc, p, "", ["id", "title", "author", "status", "rodzaj", "gatunek", "kontekst", "czasAkcji", "miejsceAkcji", "bohaterowie", "planWydarzen", "problematyka", "motifs", "pulapki"], ["cytaty"]);
  enumVal(loc, p.id, "id", [...LEKTURY].filter((x) => x !== "inne"));
  if (typeof p.id === "string") seen.push({ id: `lektura:${p.id}`, field, item: loc.item });
  text(loc, p.title, "title", "plain");
  text(loc, p.author, "author", "plain");
  enumVal(loc, p.status, "status", ["obowiazkowa-calosc", "obowiazkowa-fragmenty", "kontekst"]);
  enumVal(loc, p.rodzaj, "rodzaj", ["epika", "liryka", "dramat"]);
  text(loc, p.gatunek, "gatunek", "plain");
  text(loc, p.kontekst, "kontekst", "rich");
  text(loc, p.czasAkcji, "czasAkcji", "plain");
  text(loc, p.miejsceAkcji, "miejsceAkcji", "plain");
  if (arr(loc, p.bohaterowie, "bohaterowie")) {
    countRange(loc, p.bohaterowie.length, "bohaterowie", 3, 10, "warning", "bohaterów");
    p.bohaterowie.forEach((b, i) => {
      const f = `bohaterowie[${i}]`;
      if (!isObj(b)) { loc.r.error(loc.item, f, "oczekiwano obiektu { name, description }"); return; }
      checkKeys(loc, b, f, ["name", "description"], []);
      text(loc, b.name, join(f, "name"), "plain");
      text(loc, b.description, join(f, "description"), "rich");
    });
  }
  textArray(loc, p.planWydarzen, "planWydarzen", "rich", 8, 15, "warning");
  textArray(loc, p.problematyka, "problematyka", "rich", 3, 6, "warning");
  if (arr(loc, p.motifs, "motifs")) {
    countRange(loc, p.motifs.length, "motifs", 4, 8, "warning", "motywów");
    p.motifs.forEach((m, i) => {
      const f = `motifs[${i}]`;
      if (!isObj(m)) { loc.r.error(loc.item, f, "oczekiwano obiektu { motif, argument, example }"); return; }
      checkKeys(loc, m, f, ["motif", "argument", "example"], []);
      enumVal(loc, m.motif, join(f, "motif"), MOTIFS);
      text(loc, m.argument, join(f, "argument"), "rich");
      text(loc, m.example, join(f, "example"), "rich");
    });
  }
  if (p.cytaty !== undefined && arr(loc, p.cytaty, "cytaty")) {
    countRange(loc, p.cytaty.length, "cytaty", 0, 5, "warning", "cytatów");
    p.cytaty.forEach((c, i) => {
      const f = `cytaty[${i}]`;
      if (!isObj(c)) { loc.r.error(loc.item, f, "oczekiwano obiektu { text, comment }"); return; }
      checkKeys(loc, c, f, ["text", "comment"], []);
      text(loc, c.text, join(f, "text"), "rich");
      text(loc, c.comment, join(f, "comment"), "rich");
      if (typeof c.text === "string" && countWords(c.text) > 25) loc.r.warn(loc.item, join(f, "text"), `cytat ma ${countWords(c.text)} wyrazów (maks. 25)`);
    });
  }
  textArray(loc, p.pulapki, "pulapki", "rich", 2, 5, "warning");
}

// ---------------------------------------------------------------- module file

function validateModule(r: Reporter, d: Obj, stem: string, ids: ExerciseContext["ids"]) {
  const loc: Loc = { r };
  checkKeys(loc, d, "", ["schemaVersion", "kind", "id", "title", "description", "area", "order", "subtopics", "theory", "exercises"], ["lektury"]);
  const moduleId = stem;
  if (d.id !== stem) r.error(undefined, "id", `id pliku „${String(d.id)}” musi równać się nazwie pliku „${stem}”`);
  idFormat(loc, d.id, "id");
  text(loc, d.title, "title", "plain");
  text(loc, d.description, "description", "plain");
  enumVal(loc, d.area, "area", ["lektury", "literackie", "jezykowe", "tworzenie"]);
  if (typeof d.order !== "number" || !Number.isInteger(d.order)) r.error(undefined, "order", "oczekiwano liczby całkowitej");
  const spec: ModuleSpec | undefined = MODULE_SPEC_BY_ID[moduleId];
  if (!spec) r.warn(undefined, "id", `moduł „${moduleId}” nie występuje w PLAN.md §5.1 – nie sprawdzam limitów`);
  else {
    if (d.order !== spec.order) r.warn(undefined, "order", `PLAN.md wyznacza order = ${spec.order}`);
    if (d.area !== spec.area) r.error(undefined, "area", `PLAN.md wyznacza area = „${spec.area}”`);
  }

  // subtopics
  const subtopics = new Set<string>();
  if (arr(loc, d.subtopics, "subtopics")) {
    countRange(loc, d.subtopics.length, "subtopics", 4, 16, "warning", "podtematów");
    d.subtopics.forEach((s, i) => {
      const f = `subtopics[${i}]`;
      if (!isObj(s)) { r.error(undefined, f, "oczekiwano obiektu { id, title }"); return; }
      checkKeys(loc, s, f, ["id", "title"], []);
      if (idFormat(loc, s.id, join(f, "id"))) {
        if (subtopics.has(s.id)) r.error(undefined, join(f, "id"), `powtórzony podtemat „${s.id}”`);
        subtopics.add(s.id);
        if (spec && !spec.subtopics.includes(s.id)) r.error(undefined, join(f, "id"), `podtemat „${s.id}” nie jest na liście PLAN.md dla modułu ${moduleId} (dozwolone: ${spec.subtopics.join(", ")})`);
      }
      text(loc, s.title, join(f, "title"), "plain");
    });
    if (spec) for (const s of spec.subtopics) if (!subtopics.has(s)) r.warn(undefined, "subtopics", `brakuje obowiązkowego podtematu „${s}”`);
  }

  // theory
  const theoryPerSub: Record<string, number> = {};
  if (arr(loc, d.theory, "theory")) {
    d.theory.forEach((c, i) => {
      const f = `theory[${i}]`;
      if (!isObj(c)) { r.error(undefined, f, "oczekiwano obiektu TheoryCard"); return; }
      const cl: Loc = { r, item: typeof c.id === "string" ? c.id : f };
      checkKeys(cl, c, "", ["id", "subtopic", "title", "body"], ["pitfalls"]);
      if (idFormat(cl, c.id, "id", new RegExp(`^${escapeRe(moduleId)}-t\\d{2}$`), `${moduleId}-tNN`)) ids.push({ id: c.id as string, field: f, item: cl.item });
      if (str(cl, c.subtopic, "subtopic")) {
        if (!subtopics.has(c.subtopic)) r.error(cl.item, "subtopic", `„${c.subtopic}” nie występuje w subtopics modułu`);
        theoryPerSub[c.subtopic] = (theoryPerSub[c.subtopic] ?? 0) + 1;
      }
      text(cl, c.title, "title", "plain");
      text(cl, c.body, "body", "block");
      if (typeof c.body === "string") {
        const w = countWords(c.body);
        if (w < 80 || w > 220) r.warn(cl.item, "body", `ściąga ma ${w} wyrazów (zalecane 80–220)`);
      }
      if (c.pitfalls !== undefined) textArray(cl, c.pitfalls, "pitfalls", "rich", 0, 4, "warning");
    });
    if (spec) countRange(loc, d.theory.length, "theory", spec.theory[0], spec.theory[1], "warning", "kart teorii");
  }

  // exercises
  const exPerSub: Record<string, number> = {};
  const exercises: Obj[] = [];
  if (arr(loc, d.exercises, "exercises")) {
    d.exercises.forEach((ex, i) => {
      validateExercise(r, ex, `exercises[${i}]`, {
        mode: "module", idRe: new RegExp(`^${escapeRe(moduleId)}-\\d{3}$`), idHint: `${moduleId}-NNN`,
        subtopics, ids,
      });
      if (isObj(ex)) {
        exercises.push(ex);
        const subs = [ex.subtopic, ...(Array.isArray(ex.questions) ? ex.questions.filter(isObj).map((q) => q.subtopic) : [])];
        for (const s of new Set(subs)) if (typeof s === "string") exPerSub[s] = (exPerSub[s] ?? 0) + 1;
      }
    });
  }
  for (const s of subtopics) {
    if (!theoryPerSub[s]) r.warn(undefined, "theory", `podtemat „${s}” nie ma żadnej karty teorii (wymagana ≥ 1)`);
    if ((exPerSub[s] ?? 0) < 3) r.warn(undefined, "exercises", `podtemat „${s}” ma ${exPerSub[s] ?? 0} ćwiczeń (wymagane ≥ 3)`);
  }

  // lektury profiles
  const profileIds: string[] = [];
  if (d.lektury !== undefined && arr(loc, d.lektury, "lektury")) {
    d.lektury.forEach((p, i) => {
      validateProfile(r, p, `lektury[${i}]`, ids);
      if (isObj(p) && typeof p.id === "string") profileIds.push(p.id);
    });
  }
  if (spec?.lekturyProfiles) {
    for (const book of Object.keys(spec.lekturyProfiles)) if (!profileIds.includes(book)) r.warn(undefined, "lektury", `brak profilu lektury „${book}”`);
  }

  if (spec) moduleQuotas(r, spec, exercises);
}

function moduleQuotas(r: Reporter, spec: ModuleSpec, exercises: Obj[]) {
  const n = exercises.length;
  if (n === 0) { r.warn(undefined, "exercises", "brak ćwiczeń"); return; }
  const top: Record<string, number> = {};
  const all: Record<string, number> = {};
  const diff = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
  let tfAllSame = 0, tfCount = 0;
  const letterCount: Record<string, number> = {};
  let sc4 = 0;
  const perBook: Record<string, number> = {};
  const visit = (e: Obj, isTop: boolean) => {
    const t = String(e.type);
    if (isTop) top[t] = (top[t] ?? 0) + 1;
    all[t] = (all[t] ?? 0) + 1;
    if (t === "true_false" && Array.isArray(e.statements)) {
      tfCount++;
      const vals = e.statements.filter(isObj).map((s) => s.answer);
      if (vals.length && vals.every((v) => v === vals[0])) tfAllSame++;
    }
    if (t === "single_choice" && Array.isArray(e.options) && e.options.length === 4 && typeof e.answer === "string") {
      sc4++;
      letterCount[e.answer] = (letterCount[e.answer] ?? 0) + 1;
    }
  };
  for (const e of exercises) {
    visit(e, true);
    if (Array.isArray(e.questions)) e.questions.filter(isObj).forEach((q) => visit(q, false));
    if (typeof e.difficulty === "number") diff[e.difficulty] = (diff[e.difficulty] ?? 0) + 1;
    const books = new Set<string>([...(Array.isArray(e.lektury) ? e.lektury.map(String) : []), String(e.subtopic)]);
    for (const b of books) perBook[b] = (perBook[b] ?? 0) + 1;
  }
  const pct = (x: number) => Math.round((100 * x) / n);

  if (spec.readingSets) {
    const sets = top.reading ?? 0;
    countRange({ r }, sets, "exercises", spec.readingSets[0], spec.readingSets[1], "warning", "zestawów reading");
    countRange({ r }, n - sets, "exercises", spec.exercises[0], spec.exercises[1], "warning", "pojedynczych ćwiczeń (poza reading)");
  } else {
    countRange({ r }, n, "exercises", spec.exercises[0], spec.exercises[1], "warning", "ćwiczeń");
  }
  if (pct(diff[1]) > 25) r.warn(undefined, "exercises", `trudność 1: ${pct(diff[1])}% (maks. 25%)`);
  if (pct(diff[3]) < 20) r.warn(undefined, "exercises", `trudność 3: ${pct(diff[3])}% (min. 20%)`);
  if (pct(diff[2]) < 45 || pct(diff[2]) > 55) r.warn(undefined, "exercises", `trudność 2: ${pct(diff[2])}% (cel 45–55%)`);
  const distinct = Object.keys(all).length;
  if (distinct < 6) r.warn(undefined, "exercises", `użyto ${distinct} typów ćwiczeń (min. 6)`);
  if (pct(all.open_answer ?? 0) < 10) r.warn(undefined, "exercises", `open_answer: ${pct(all.open_answer ?? 0)}% (min. 10%)`);
  if (pct(top.flashcard ?? 0) > 15) r.warn(undefined, "exercises", `fiszki: ${pct(top.flashcard ?? 0)}% (maks. 15%)`);
  for (const [t, c] of Object.entries(top)) {
    if (t !== spec.dominantTypeAllowed && pct(c) > 35) r.warn(undefined, "exercises", `typ ${t}: ${pct(c)}% ćwiczeń (maks. 35%)`);
  }
  for (const [t, min] of Object.entries(spec.requiredTypes ?? {})) {
    if ((all[t] ?? 0) < (min ?? 0)) r.warn(undefined, "exercises", `typ ${t}: ${all[t] ?? 0} (wymagane ≥ ${min})`);
  }
  for (const [t, max] of Object.entries(spec.maxTypes ?? {})) {
    if ((all[t] ?? 0) > (max ?? Infinity)) r.warn(undefined, "exercises", `typ ${t}: ${all[t] ?? 0} (maks. ${max})`);
  }
  if (tfCount >= 5 && tfAllSame / tfCount > 0.2) r.warn(undefined, "exercises", `true_false: ${tfAllSame} z ${tfCount} zestawów ma same P albo same F (maks. 1 na 5)`);
  if (sc4 >= 10) {
    for (const [letter, c] of Object.entries(letterCount)) {
      if (c / sc4 > 0.4) r.warn(undefined, "exercises", `single_choice: odpowiedź ${letter} jest poprawna w ${Math.round((100 * c) / sc4)}% zadań (maks. 40%)`);
    }
  }
  for (const [book, min] of Object.entries(spec.lekturyProfiles ?? {})) {
    if ((perBook[book] ?? 0) < (min ?? 0)) r.warn(undefined, "exercises", `lektura „${book}”: ${perBook[book] ?? 0} ćwiczeń (wymagane ≥ ${min})`);
  }
}

// ---------------------------------------------------------------- essay topics, essay file

function validateTopic(r: Reporter, t: unknown, field: string, idRe: RegExp, idHint: string, ids: ExerciseContext["ids"]): Obj | undefined {
  if (!isObj(t)) { r.error(undefined, field, "oczekiwano obiektu EssayTopic"); return undefined; }
  const loc: Loc = { r, item: typeof t.id === "string" ? t.id : field };
  checkKeys(loc, t, "", ["id", "form", "prompt", "requirements", "lekturaRule", "needsSecondWork", "motifs", "suggestedLektury", "planHints", "difficulty"], ["requiredLektura", "source"]);
  if (idFormat(loc, t.id, "id", idRe, idHint)) ids.push({ id: t.id as string, field, item: loc.item });
  enumVal(loc, t.form, "form", ["rozprawka", "przemowienie", "opowiadanie"]);
  text(loc, t.prompt, "prompt", "rich");
  if (typeof t.prompt === "string" && /200 wyraz/.test(t.prompt)) r.warn(loc.item, "prompt", "nie dopisuj zdania o 200 wyrazach – aplikacja dodaje je sama");
  textArray(loc, t.requirements, "requirements", "rich", 2, 5, "error");
  enumVal(loc, t.lekturaRule, "lekturaRule", ["wybrana-obowiazkowa", "wskazana"]);
  if (t.lekturaRule === "wskazana") {
    if (t.requiredLektura === undefined) r.error(loc.item, "requiredLektura", "wymagane, gdy lekturaRule = „wskazana”");
    else enumVal(loc, t.requiredLektura, "requiredLektura", LEKTURY);
  } else if (t.requiredLektura !== undefined) r.error(loc.item, "requiredLektura", "dozwolone tylko, gdy lekturaRule = „wskazana”");
  if (t.needsSecondWork !== undefined && typeof t.needsSecondWork !== "boolean") r.error(loc.item, "needsSecondWork", "oczekiwano true/false");
  if (arr(loc, t.motifs, "motifs")) {
    countRange(loc, t.motifs.length, "motifs", 1, 3, "error", "motywów");
    t.motifs.forEach((m, i) => enumVal(loc, m, `motifs[${i}]`, MOTIFS));
  }
  if (arr(loc, t.suggestedLektury, "suggestedLektury")) {
    countRange(loc, t.suggestedLektury.length, "suggestedLektury", 3, 5, "error", "propozycji lektur");
    t.suggestedLektury.forEach((s, i) => {
      const f = `suggestedLektury[${i}]`;
      if (!isObj(s)) { r.error(loc.item, f, "oczekiwano obiektu { lektura, why }"); return; }
      checkKeys(loc, s, f, ["lektura", "why"], []);
      enumVal(loc, s.lektura, join(f, "lektura"), LEKTURY);
      text(loc, s.why, join(f, "why"), "rich");
    });
  }
  textArray(loc, t.planHints, "planHints", "rich", 3, 6, "error");
  if (t.difficulty !== 1 && t.difficulty !== 2 && t.difficulty !== 3) r.error(loc.item, "difficulty", "oczekiwano 1, 2 lub 3");
  text(loc, t.source, "source", "plain");
  return t;
}

function validateEssayFile(r: Reporter, d: Obj, stem: string, ids: ExerciseContext["ids"]) {
  const loc: Loc = { r };
  checkKeys(loc, d, "", ["schemaVersion", "kind", "id", "title", "description", "guides", "topics", "modelEssays", "phraseBank"], []);
  if (d.id !== "wypracowanie" || stem !== "wypracowanie") r.error(undefined, "id", "plik wypracowania musi nazywać się wypracowanie.json i mieć id „wypracowanie”");
  text(loc, d.title, "title", "plain");
  text(loc, d.description, "description", "plain");

  if (arr(loc, d.guides, "guides")) {
    countRange(loc, d.guides.length, "guides", 10, 14, "warning", "kart poradnika");
    d.guides.forEach((g, i) => {
      const f = `guides[${i}]`;
      if (!isObj(g)) { r.error(undefined, f, "oczekiwano obiektu EssayGuide"); return; }
      const gl: Loc = { r, item: typeof g.id === "string" ? g.id : f };
      checkKeys(gl, g, "", ["id", "form", "title", "body"], ["pitfalls"]);
      if (idFormat(gl, g.id, "id", /^wypracowanie-t\d{2}$/, "wypracowanie-tNN")) ids.push({ id: g.id as string, field: f, item: gl.item });
      enumVal(gl, g.form, "form", ["rozprawka", "przemowienie", "opowiadanie", "wszystkie"]);
      text(gl, g.title, "title", "plain");
      text(gl, g.body, "body", "block");
      if (typeof g.body === "string") {
        const w = countWords(g.body);
        if (w < 120 || w > 300) r.warn(gl.item, "body", `karta ma ${w} wyrazów (zalecane 120–300)`);
      }
      if (g.pitfalls !== undefined) textArray(gl, g.pitfalls, "pitfalls", "rich", 0, 6, "warning");
    });
  }

  const topics = new Map<string, Obj>();
  if (arr(loc, d.topics, "topics")) {
    countRange(loc, d.topics.length, "topics", 24, 30, "warning", "tematów");
    d.topics.forEach((t, i) => {
      const o = validateTopic(r, t, `topics[${i}]`, /^temat-\d{2}$/, "temat-NN", ids);
      if (o && typeof o.id === "string") topics.set(o.id, o);
    });
    const byForm = (f: string) => [...topics.values()].filter((t) => t.form === f).length;
    countRange(loc, byForm("opowiadanie"), "topics", 10, 12, "warning", "tematów opowiadania");
    countRange(loc, byForm("przemowienie"), "topics", 8, 10, "warning", "tematów przemówienia");
    countRange(loc, byForm("rozprawka"), "topics", 7, 9, "warning", "tematów rozprawki");
    const wsk = [...topics.values()].filter((t) => t.lekturaRule === "wskazana").length;
    if (wsk < 4) r.warn(undefined, "topics", `tematów z lekturaRule „wskazana”: ${wsk} (wymagane ≥ 4)`);
    const used = new Set([...topics.values()].flatMap((t) => (Array.isArray(t.motifs) ? t.motifs.map(String) : [])));
    const missing = MOTIF_IDS.filter((m) => !used.has(m));
    if (missing.length) r.warn(undefined, "topics", `motywy bez żadnego tematu: ${missing.join(", ")}`);
  }

  if (arr(loc, d.modelEssays, "modelEssays")) {
    countRange(loc, d.modelEssays.length, "modelEssays", 9, 12, "warning", "wzorów");
    const counts: Record<string, number> = {};
    d.modelEssays.forEach((m, i) => {
      const f = `modelEssays[${i}]`;
      if (!isObj(m)) { r.error(undefined, f, "oczekiwano obiektu ModelEssay"); return; }
      const ml: Loc = { r, item: typeof m.id === "string" ? m.id : f };
      checkKeys(ml, m, "", ["id", "topicId", "form", "level", "paragraphs", "scores", "commentary"], []);
      if (idFormat(ml, m.id, "id", /^wzor-\d{2}$/, "wzor-NN")) ids.push({ id: m.id as string, field: f, item: ml.item });
      if (str(ml, m.topicId, "topicId")) {
        const topic = topics.get(m.topicId);
        if (!topic) r.error(ml.item, "topicId", `temat „${m.topicId}” nie istnieje w topics`);
        else if (topic.form !== m.form) r.error(ml.item, "form", `forma „${String(m.form)}” różni się od formy tematu („${String(topic.form)}”)`);
      }
      enumVal(ml, m.form, "form", ["rozprawka", "przemowienie", "opowiadanie"]);
      enumVal(ml, m.level, "level", ["wzorcowe", "przecietne"]);
      counts[`${String(m.form)}/${String(m.level)}`] = (counts[`${String(m.form)}/${String(m.level)}`] ?? 0) + 1;
      let words = 0;
      if (arr(ml, m.paragraphs, "paragraphs")) {
        if (m.paragraphs.length === 0) r.error(ml.item, "paragraphs", "brak akapitów");
        m.paragraphs.forEach((p, j) => {
          const pf = `paragraphs[${j}]`;
          if (!isObj(p)) { r.error(ml.item, pf, "oczekiwano obiektu { text, roles, note? }"); return; }
          checkKeys(ml, p, pf, ["text", "roles"], ["note"]);
          text(ml, p.text, join(pf, "text"), "rich");
          if (typeof p.text === "string") words += countWords(p.text);
          text(ml, p.note, join(pf, "note"), "rich");
          if (arr(ml, p.roles, join(pf, "roles"))) {
            countRange(ml, p.roles.length, join(pf, "roles"), 1, 3, "error", "ról");
            p.roles.forEach((ro, k) => enumVal(ml, ro, `${pf}.roles[${k}]`, ROLES));
          }
        });
      }
      if (m.level === "wzorcowe" && (words < 220 || words > 320)) r.warn(ml.item, "paragraphs", `wypracowanie wzorcowe ma ${words} wyrazów (wymagane 220–320)`);
      if (m.level === "przecietne" && words < 181) r.warn(ml.item, "paragraphs", `wypracowanie ma ${words} wyrazów (≤ 180 → kryteria 4–8 = 0)`);
      if (isObj(m.scores)) {
        checkKeys(ml, m.scores, "scores", Object.keys(ESSAY_SCORE_MAX), []);
        let total = 0;
        for (const [k, max] of Object.entries(ESSAY_SCORE_MAX)) {
          intIn(ml, m.scores[k], `scores.${k}`, 0, max);
          if (typeof m.scores[k] === "number") total += m.scores[k] as number;
        }
        if (m.level === "wzorcowe" && (total < 18 || total > 20)) r.warn(ml.item, "scores", `suma ${total}, dla „wzorcowe” wymagane 18–20`);
        if (m.level === "przecietne" && (total < 9 || total > 14)) r.warn(ml.item, "scores", `suma ${total}, dla „przecietne” wymagane 9–14`);
      } else if (m.scores !== undefined) r.error(ml.item, "scores", "oczekiwano obiektu EssayScores");
      text(ml, m.commentary, "commentary", "block");
    });
    for (const f of ["rozprawka", "przemowienie", "opowiadanie"]) {
      if ((counts[`${f}/wzorcowe`] ?? 0) < 3) r.warn(undefined, "modelEssays", `forma ${f}: ${counts[`${f}/wzorcowe`] ?? 0} wypracowań wzorcowych (wymagane ≥ 3)`);
      if ((counts[`${f}/przecietne`] ?? 0) < 1) r.warn(undefined, "modelEssays", `forma ${f}: brak wypracowania „przecietne” (wymagane ≥ 1)`);
    }
  }

  if (arr(loc, d.phraseBank, "phraseBank")) {
    countRange(loc, d.phraseBank.length, "phraseBank", 8, 14, "warning", "grup zwrotów");
    d.phraseBank.forEach((g, i) => {
      const f = `phraseBank[${i}]`;
      if (!isObj(g)) { r.error(undefined, f, "oczekiwano obiektu PhraseGroup"); return; }
      const gl: Loc = { r, item: typeof g.id === "string" ? g.id : f };
      checkKeys(gl, g, "", ["id", "form", "title", "phrases"], []);
      if (idFormat(gl, g.id, "id")) ids.push({ id: `phrase:${g.id as string}`, field: f, item: gl.item });
      enumVal(gl, g.form, "form", ["rozprawka", "przemowienie", "opowiadanie", "wszystkie"]);
      text(gl, g.title, "title", "plain");
      textArray(gl, g.phrases, "phrases", "plain", 5, 12, "warning");
    });
  }
}

// ---------------------------------------------------------------- exam file

const AUTO_TYPES = new Set(["single_choice", "multiple_choice", "true_false", "matching", "fill_blank", "inline_choice", "ordering", "find_error", "insert_punctuation", "sentence_analysis"]);
const NO_PROPORTIONAL = new Set(["multiple_choice", "find_error", "insert_punctuation", "single_choice", "ordering"]);

function validateExam(r: Reporter, d: Obj, stem: string, ids: ExerciseContext["ids"]) {
  const loc: Loc = { r };
  checkKeys(loc, d, "", ["schemaVersion", "kind", "id", "title", "description", "durationMinutes", "passages", "tasks", "essayTopics"], []);
  const examId = stem;
  if (d.id !== stem) r.error(undefined, "id", `id pliku „${String(d.id)}” musi równać się nazwie pliku „${stem}”`);
  idFormat(loc, d.id, "id");
  text(loc, d.title, "title", "plain");
  text(loc, d.description, "description", "plain");
  if (d.durationMinutes !== 150) r.error(undefined, "durationMinutes", "musi wynosić 150");

  const passageIds: string[] = [];
  if (arr(loc, d.passages, "passages")) {
    if (d.passages.length !== 2) r.error(undefined, "passages", `wymagane dokładnie 2 teksty, jest ${d.passages.length}`);
    let words = 0;
    d.passages.forEach((p, i) => {
      validatePassage({ r, item: `passages[${i}]` }, p, "", "exam", examId, i);
      if (isObj(p)) {
        if (typeof p.id === "string") { passageIds.push(p.id); ids.push({ id: p.id, field: `passages[${i}]` }); }
        if (typeof p.text === "string") words += countWords(p.text);
        if (i === 0 && p.kind === "nieliteracki") r.error(`passages[0]`, "kind", "pierwszy tekst musi być literacki (epika, poezja, dramat)");
        if (i === 1 && p.kind !== "nieliteracki") r.error(`passages[1]`, "kind", "drugi tekst musi mieć kind „nieliteracki”");
      }
    });
    if (words > 1000) r.warn(undefined, "passages", `teksty mają razem ${words} wyrazów (maks. 1000)`);
  }

  if (arr(loc, d.tasks, "tasks")) {
    countRange(loc, d.tasks.length, "tasks", 16, 20, "warning", "zadań");
    let total = 0, openPts = 0, lastPassageIdx = -1, orderWarned = false;
    const typeCount: Record<string, number> = {};
    let lang = 0, otherBook = 0, functional = 0, picture = 0;
    const numbers: string[] = [];
    d.tasks.forEach((task, i) => {
      const f = `tasks[${i}]`;
      if (!isObj(task)) { r.error(undefined, f, "oczekiwano obiektu ExamTask"); return; }
      const tl: Loc = { r, item: `zadanie ${typeof task.number === "string" ? task.number : i + 1}` };
      checkKeys(tl, task, "", ["number", "points", "exercise"], ["passageId", "scoring"]);
      if (str(tl, task.number, "number")) {
        if (!/^\d+(\.\d+)?$/.test(task.number)) r.error(tl.item, "number", "numer w formacie „1”, „8.1”");
        if (numbers.includes(task.number)) r.error(tl.item, "number", "powtórzony numer zadania");
        numbers.push(task.number);
      }
      if (task.passageId !== undefined && str(tl, task.passageId, "passageId")) {
        const idx = passageIds.indexOf(task.passageId);
        if (idx < 0) r.error(tl.item, "passageId", `„${task.passageId}” nie jest id żadnego tekstu`);
        else {
          if (idx < lastPassageIdx && !orderWarned) { r.warn(tl.item, "passageId", "zadania do tekstu 1 muszą poprzedzać zadania do tekstu 2"); orderWarned = true; }
          lastPassageIdx = Math.max(lastPassageIdx, idx);
        }
      }
      intIn(tl, task.points, "points", 1, 4);
      const pts = typeof task.points === "number" ? task.points : 0;
      total += pts;
      const ex = task.exercise;
      validateExercise(r, ex, `${f}.exercise`, {
        mode: "exam", idRe: new RegExp(`^${escapeRe(examId)}-z\\d{2}[a-z]?$`), idHint: `${examId}-zNN`,
        examSubtopics: true, ids,
      });
      if (!isObj(ex)) return;
      const et = String(ex.type);
      const exItem = typeof ex.id === "string" ? ex.id : tl.item;
      typeCount[et] = (typeCount[et] ?? 0) + 1;
      if (task.scoring !== undefined) {
        enumVal(tl, task.scoring, "scoring", ["all", "proportional"]);
        if (!AUTO_TYPES.has(et)) r.error(tl.item, "scoring", "scoring dozwolone tylko dla zadań ocenianych automatycznie");
        if (task.scoring === "proportional") {
          if (pts < 2) r.error(tl.item, "scoring", "proportional wymaga points ≥ 2");
          if (NO_PROPORTIONAL.has(et)) r.error(tl.item, "scoring", `proportional jest niedozwolone dla typu ${et}`);
        }
      }
      if (et === "open_answer") {
        if (rubricSum(ex) !== pts) r.error(exItem, "rubric", `suma punktów rubryki (${rubricSum(ex)}) musi równać się points zadania (${pts})`);
      } else if (ex.points !== undefined && ex.points !== pts) {
        r.error(exItem, "points", `exercise.points (${String(ex.points)}) musi równać się points zadania (${pts})`);
      }
      if (et === "open_answer" || et === "fill_blank" || et === "insert_punctuation") openPts += pts;
      const sub = String(ex.subtopic);
      if (sub.startsWith("jezyk-")) lang++;
      if (Array.isArray(ex.lektury) && ex.lektury.length && !task.passageId) otherBook++;
      if (sub === "forma-uzytkowa") {
        functional++;
        if (et !== "open_answer" || pts !== 3) r.warn(tl.item, "exercise", "forma użytkowa: open_answer za 3 punkty");
      }
      if (isObj(ex.stimulus) && ex.stimulus.kind === "opis_obrazu") picture++;
    });
    // sub-tasks consecutive
    const majors = numbers.map((n) => n.split(".")[0]);
    majors.forEach((m, i) => { if (i > 0 && majors.indexOf(m) < i - 1 && majors[i - 1] !== m) r.error(`zadanie ${numbers[i]}`, "number", "podpunkty jednego zadania muszą następować po sobie"); });

    const w = (msg: string) => r.warn(undefined, "tasks", msg);
    if (total !== 25) w(`suma punktów części I: ${total} (wymagane 25)`);
    if (openPts < 12 || openPts > 16) w(`punkty za open_answer + fill_blank + insert_punctuation: ${openPts} (wymagane 12–16)`);
    if ((typeCount.true_false ?? 0) < 2) w(`true_false: ${typeCount.true_false ?? 0} (wymagane ≥ 2)`);
    if ((typeCount.single_choice ?? 0) < 3) w(`single_choice: ${typeCount.single_choice ?? 0} (wymagane ≥ 3)`);
    if ((typeCount.matching ?? 0) < 1) w("brak zadania matching (wymagane ≥ 1)");
    if ((typeCount.insert_punctuation ?? 0) < 1) w("brak zadania insert_punctuation (wymagane ≥ 1)");
    if (lang < 3) w(`zadania językowe (subtopic jezyk-…): ${lang} (wymagane ≥ 3)`);
    if (otherBook < 2) w(`zadania wymagające znajomości innej lektury (lektury, bez passageId): ${otherBook} (wymagane ≥ 2)`);
    if (functional !== 1) w(`formy użytkowe (subtopic forma-uzytkowa): ${functional} (wymagane dokładnie 1)`);
    if (picture < 1) w("brak zadania ze stimulus kind „opis_obrazu” (wymagane ≥ 1)");
  }

  if (arr(loc, d.essayTopics, "essayTopics")) {
    if (d.essayTopics.length !== 2) r.error(undefined, "essayTopics", `wymagane dokładnie 2 tematy, jest ${d.essayTopics.length}`);
    d.essayTopics.forEach((t, i) => {
      const o = validateTopic(r, t, `essayTopics[${i}]`, new RegExp(`^${escapeRe(examId)}-temat-\\d$`), `${examId}-temat-${i + 1}`, ids);
      if (!o) return;
      if (i === 0 && o.form === "opowiadanie") r.error(String(o.id), "form", "pierwszy temat musi być argumentacyjny (rozprawka albo przemowienie)");
      if (i === 1 && o.form !== "opowiadanie") r.error(String(o.id), "form", "drugi temat musi być opowiadaniem");
    });
  }
}

// ---------------------------------------------------------------- entry points

function stemOf(path: string) {
  const base = path.split(/[\\/]/).pop() ?? path;
  return base.replace(/\.json$/i, "");
}

function expectedKind(path: string): "module" | "exam" | "essay" | undefined {
  const parts = path.split(/[\\/]/);
  const dir = parts[parts.length - 2];
  if (dir === "modules") return "module";
  if (dir === "exams") return "exam";
  if (stemOf(path) === "wypracowanie") return "essay";
  return undefined;
}

export interface ValidateOptions {
  /** check id uniqueness across all given files (default true) */
  crossFile?: boolean;
}

export function validateAll(files: ContentInput[], opts: ValidateOptions = {}): Issue[] {
  const issues: Issue[] = [];
  const allIds: { id: string; file: string; field: string; item?: string }[] = [];
  for (const f of files) {
    const r = new Reporter(f.path);
    if (f.parseError !== undefined) {
      r.error(undefined, undefined, `niepoprawny JSON: ${f.parseError}`);
      issues.push(...r.issues);
      continue;
    }
    const d = f.data;
    const stem = stemOf(f.path);
    if (!isObj(d)) { r.error(undefined, undefined, "plik musi zawierać obiekt JSON"); issues.push(...r.issues); continue; }
    if (d.schemaVersion !== 1) r.error(undefined, "schemaVersion", "musi wynosić 1");
    const exp = expectedKind(f.path);
    const kind = d.kind;
    if (exp && kind !== exp) r.error(undefined, "kind", `w tym katalogu kind musi być „${exp}”, jest ${JSON.stringify(kind)}`);
    const ids: ExerciseContext["ids"] = [];
    const k = exp ?? kind;
    if (k === "module") validateModule(r, d, stem, ids);
    else if (k === "exam") validateExam(r, d, stem, ids);
    else if (k === "essay") validateEssayFile(r, d, stem, ids);
    else r.error(undefined, "kind", `nieznany kind ${JSON.stringify(kind)} (module | exam | essay)`);
    // duplicates within file
    const seen = new Map<string, string>();
    for (const x of ids) {
      if (seen.has(x.id)) r.error(x.item, "id", `identyfikator „${x.id}” powtarza się w pliku`);
      seen.set(x.id, x.field);
      allIds.push({ ...x, file: f.path });
    }
    issues.push(...r.issues);
  }
  if (opts.crossFile !== false) {
    const byId = new Map<string, string>();
    for (const x of allIds) {
      const prev = byId.get(x.id);
      if (prev !== undefined && prev !== x.file) {
        issues.push({ severity: x.id.startsWith("lektura:") ? "warning" : "error", file: x.file, itemId: x.item, field: "id", message: `identyfikator „${x.id.replace(/^lektura:/, "profil ")}” występuje też w ${prev}` });
      } else if (prev === undefined) byId.set(x.id, x.file);
    }
  }
  return issues;
}

export function summarize(issues: Issue[]) {
  return {
    errors: issues.filter((i) => i.severity === "error").length,
    warnings: issues.filter((i) => i.severity === "warning").length,
  };
}
