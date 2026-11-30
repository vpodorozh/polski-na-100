import { describe, it, expect } from "vitest";
import { validateAll, formatIssue, type Issue } from "../src/content/validate";
import { loadInputs, readJson } from "./helpers";

const errorsOf = (issues: Issue[]) => issues.filter((i) => i.severity === "error");
const FIX = "tests/fixtures/content";
const fixtureModule = () => readJson<Record<string, any>>(`${FIX}/modules/fixture-modul.json`);
const fixtureExam = () => readJson<Record<string, any>>(`${FIX}/exams/egzamin-testowy.json`);
const fixtureEssay = () => readJson<Record<string, any>>(`${FIX}/wypracowanie.json`);
const mod = (data: unknown) => validateAll([{ path: "x/modules/fixture-modul.json", data }]);
const exam = (data: unknown) => validateAll([{ path: "x/exams/egzamin-testowy.json", data }]);
const essay = (data: unknown) => validateAll([{ path: "x/wypracowanie.json", data }]);
const has = (issues: Issue[], re: RegExp, sev: "error" | "warning" = "error") =>
  issues.some((i) => i.severity === sev && re.test(formatIssue(i)));

describe("content in src/content (whatever exists)", () => {
  const inputs = loadInputs("src/content");
  it("has no schema errors", () => {
    const issues = validateAll(inputs);
    const errors = errorsOf(issues);
    if (errors.length) console.error(errors.slice(0, 50).map(formatIssue).join("\n"));
    const warnings = issues.length - errors.length;
    if (warnings) console.info(`content: ${inputs.length} files, ${warnings} quota warnings (npm run validate:content)`);
    expect(errors.length).toBe(0);
  });
});

describe("fixtures (every example from CONTENT_SCHEMA.md)", () => {
  it("validate without errors", () => {
    const issues = validateAll(loadInputs(FIX));
    expect(errorsOf(issues).map(formatIssue)).toEqual([]);
  });
  it("fixture module contains every exercise type", () => {
    const types = new Set(fixtureModule().exercises.map((e: { type: string }) => e.type));
    expect(types.size).toBe(13);
  });
});

describe("broken fixtures fail with clear messages", () => {
  const issues = validateAll(loadInputs("tests/fixtures/broken"));
  const msgs = issues.map(formatIssue);
  it.each([
    /zly-modul\.json.*colour: nieznane pole/,
    /id pliku „inny-modul” musi równać się nazwie pliku „zly-modul”/,
    /\[zly-modul-001\] answer: przyporządkowanie nie może być w kolejności/,
    /\[zly-modul-002\] answer: kolejność items musi różnić się/,
    /\[zly-modul-003\] text: luki muszą być numerowane/,
    /\[zly-modul-003\] blanks\[0\]\.accepted\[1\]: „Ma\.” po normalizacji/,
    /\[zly-modul-004\] answer: „E” nie jest id/,
    /\[zly-modul-004\] prompt: niezamknięte pogrubienie/,
    /\[zly-modul-004\] difficulty/,
    /\[zly-modul-005\] text: za mało pustych miejsc/,
    /\[zly-modul-006\] points: nieznane pole/,
    /\[zly-modul-006\] rubric: suma punktów rubryki: 5/,
    /\[zly-modul-007\] explanation: nieznane pole/,
    /\[zly-modul-007\] type: nieznany typ/,
    /\[zly-modul-007\] id: identyfikator „zly-modul-007” powtarza się/,
    /\[zly-modul-t1\] body: prosty cudzysłów/,
    /\[zly-modul-t1\] body: „ - ”/,
    /niepoprawny-json\.json.*niepoprawny JSON/,
    /\[zadanie 1\] scoring: proportional jest niedozwolone dla typu single_choice/,
    /\[zly-egzamin-z02\] rubric: suma punktów rubryki \(1\) musi równać się points zadania \(3\)/,
    /\[zly-egzamin-z01\] subtopic: w egzaminie subtopic musi/,
    /durationMinutes: musi wynosić 150/,
    /\[zadanie 1\] passageId: „zly-egzamin-tekst-9” nie jest id/,
  ])("reports %s", (re) => {
    expect(msgs.some((m) => re.test(m))).toBe(true);
  });
});

describe("validator rules (mutations of valid fixtures)", () => {
  it("rejects unknown kind / wrong directory kind / schemaVersion", () => {
    expect(has(validateAll([{ path: "a/b.json", data: { kind: "foo", schemaVersion: 1 } }]), /nieznany kind/)).toBe(true);
    const m = fixtureModule(); m.kind = "exam"; m.schemaVersion = 2;
    const issues = mod(m);
    expect(has(issues, /kind musi być „module”/)).toBe(true);
    expect(has(issues, /schemaVersion: musi wynosić 1/)).toBe(true);
    expect(has(validateAll([{ path: "a/modules/x.json", data: [] }]), /obiekt JSON/)).toBe(true);
  });

  it("checks subtopic references and module spec subtopics", () => {
    const m = fixtureModule();
    m.exercises[0].subtopic = "brak";
    expect(has(mod(m), /\[fixture-modul-001\] subtopic: „brak” nie występuje/)).toBe(true);
    const s = { ...fixtureModule(), id: "skladnia" };
    const issues = validateAll([{ path: "x/modules/skladnia.json", data: s }]);
    expect(has(issues, /podtemat „imieslowy” nie jest na liście PLAN\.md/)).toBe(true);
    expect(has(issues, /brakuje obowiązkowego podtematu „przeksztalcenia”/, "warning")).toBe(true);
    expect(has(issues, /typ sentence_analysis: 1 \(wymagane ≥ 14\)/, "warning")).toBe(true);
  });

  it("text rules: html, url, emoji, backtick, nested emphasis, reserved sequences", () => {
    const m = fixtureModule();
    m.exercises[0].prompt = "<b>x</b> http://a.pl `x` ***x*** {{1}} [[a|b]] {,} 😀";
    const issues = mod(m);
    for (const re of [/HTML/, /URL/, /backtick/, /zagnieżdżone/, /\{\{ \}\} są zarezerwowane/, /\[\[ \]\] są zarezerwowane/, /\{,\} jest zarezerwowana/, /emoji/]) {
      expect(has(issues, re), String(re)).toBe(true);
    }
    const m2 = fixtureModule();
    m2.exercises[0].options[0].text = "zdanie *kursywa";
    m2.exercises[0].options[1].text = "__podkreślenie";
    m2.exercises[0].hint = "## Nagłówek...";
    const i2 = mod(m2);
    expect(has(i2, /niezamknięta kursywa/)).toBe(true);
    expect(has(i2, /niezamknięte podkreślenie/)).toBe(true);
    expect(has(i2, /nagłówek „## ” działa tylko/, "warning")).toBe(true);
    expect(has(i2, /wielokropka/, "warning")).toBe(true);
  });

  it("multiple_choice / true_false / matching rules", () => {
    const m = fixtureModule();
    m.exercises[1].answer = ["C", "A"];
    m.exercises[2].statements = [{ text: "a", answer: "tak" }];
    m.exercises[3].answer = { "1": "D", "2": "D", "3": "B", "5": "Z" };
    const issues = mod(m);
    expect(has(issues, /alfabetycznej/)).toBe(true);
    expect(has(issues, /liczba stwierdzeń: 1/)).toBe(true);
    expect(has(issues, /oczekiwano true albo false/)).toBe(true);
    expect(has(issues, /brak przyporządkowania dla: 4/)).toBe(true);
    expect(has(issues, /klucze spoza left: 5/)).toBe(true);
    expect(has(issues, /najwyżej raz/)).toBe(true);
  });

  it("inline_choice / find_error / sentence_analysis rules", () => {
    const m = fixtureModule();
    m.exercises[5].gaps[0].answer = "Nie ma";
    m.exercises[5].gaps[1].options = ["a", "a"];
    m.exercises[7].text = "To jest x[[zle|zle]]y i *[[a|b]]* tekst.";
    m.exercises[9].segments = [{ text: "A", label: "podmiot" }, { text: "B", label: "nieznana" }, { text: "C" }];
    m.exercises[9].labels = ["podmiot", "podmiot", "orzeczenie"];
    const issues = mod(m);
    expect(has(issues, /„Nie ma” nie jest dokładnie równe/)).toBe(true);
    expect(has(issues, /opcje muszą być różne/)).toBe(true);
    expect(has(issues, /identyczne/)).toBe(true);
    expect(has(issues, /całe wyrazy/)).toBe(true);
    expect(has(issues, /wewnątrz wyróżnienia/)).toBe(true);
    expect(has(issues, /etykieta "nieznana" nie występuje/)).toBe(true);
    expect(has(issues, /etykiety muszą być różne/)).toBe(true);
    expect(has(issues, /brak pola label/)).toBe(true);
  });

  it("reading rules", () => {
    const m = fixtureModule();
    const r = m.exercises[10];
    r.questions = r.questions.filter((q: { type: string }) => q.type !== "open_answer");
    r.questions[0].id = "zle-id";
    r.passage.text = "Za krótki tekst.";
    r.points = 2;
    r.difficulty = 3;
    const issues = mod(m);
    expect(has(issues, /co najmniej jedno pytanie open_answer/)).toBe(true);
    expect(has(issues, /liczba pytań: 2/)).toBe(true);
    expect(has(issues, /zły format – oczekiwano fixture-modul-011-q1/)).toBe(true);
    expect(has(issues, /tekst ma 3 wyrazów, wymagane 150–450/)).toBe(true);
    expect(has(issues, /points: nieznane pole/)).toBe(true);
    expect(has(issues, /najwyższej trudności pytań \(2\)/)).toBe(true);
    const m2 = fixtureModule();
    m2.exercises[10].passage = { kind: "poezja", title: "W", text: "a\nb\nc" , id: "x"};
    m2.exercises[10].questions.push({ ...m2.exercises[0], id: "fixture-modul-011-q4", type: "flashcard", back: "x" });
    const i2 = mod(m2);
    expect(has(i2, /wiersz ma 3 wersów/)).toBe(true);
    expect(has(i2, /passage w ćwiczeniu reading nie ma pola id/)).toBe(true);
    expect(has(i2, /typ „flashcard” jest niedozwolony jako pytanie w reading/)).toBe(true);
  });

  it("module quotas are warnings, not errors", () => {
    const m = { ...fixtureModule(), id: "ortografia-interpunkcja", order: 3 };
    const issues = validateAll([{ path: "x/modules/ortografia-interpunkcja.json", data: m }]);
    expect(has(issues, /liczba ćwiczeń: 13, wymagane 70–80/, "warning")).toBe(true);
    expect(has(issues, /order/, "warning")).toBe(true);
    expect(has(issues, /typ insert_punctuation: 1 \(wymagane ≥ 15\)/, "warning")).toBe(true);
    const lek = validateAll([{ path: "x/modules/lektury-dramat.json", data: { ...fixtureModule(), id: "lektury-dramat", area: "lektury", order: 8 } }]);
    expect(has(lek, /brak profilu lektury „zemsta”/, "warning")).toBe(true);
    expect(has(lek, /lektura „balladyna”: 1 ćwiczeń \(wymagane ≥ 14\)/, "warning")).toBe(true);
    const cz = validateAll([{ path: "x/modules/czytanie-ze-zrozumieniem.json", data: { ...fixtureModule(), id: "czytanie-ze-zrozumieniem", area: "literackie", order: 6 } }]);
    expect(has(cz, /zestawów reading: 1/, "warning")).toBe(true);
  });

  it("single_choice letter distribution and true_false all-same warnings", () => {
    const m: Record<string, any> = { ...fixtureModule(), id: "skladnia", order: 3 };
    const base = m.exercises[0];
    const tf = m.exercises[2];
    for (let i = 0; i < 12; i++) m.exercises.push({ ...base, id: `skladnia-${String(100 + i)}` });
    for (let i = 0; i < 6; i++) m.exercises.push({ ...tf, id: `skladnia-${String(200 + i)}`, statements: [{ text: "a", answer: true }, { text: "b", answer: true }] });
    m.exercises = m.exercises.map((e: any, i: number) => ({ ...e, id: e.id.startsWith("skladnia") ? e.id : `skladnia-${String(i + 1).padStart(3, "0")}` }));
    const issues = validateAll([{ path: "x/modules/skladnia.json", data: m }]);
    expect(has(issues, /odpowiedź D jest poprawna/, "warning")).toBe(true);
    expect(has(issues, /same P albo same F/, "warning")).toBe(true);
  });

  it("lektura profile checks", () => {
    const m = fixtureModule();
    m.lektury[0].id = "inne";
    m.lektury[0].motifs[0].motif = "nieznany";
    m.lektury[0].cytaty = [{ text: Array(30).fill("słowo").join(" "), comment: "ok" }];
    m.lektury[0].bohaterowie = [{ name: "X" }];
    const issues = mod(m);
    expect(has(issues, /niedozwolona wartość "inne"/)).toBe(true);
    expect(has(issues, /niedozwolona wartość "nieznany"/)).toBe(true);
    expect(has(issues, /cytat ma 30 wyrazów/, "warning")).toBe(true);
    expect(has(issues, /bohaterowie\[0\]\.description: brak wymaganego pola/)).toBe(true);
  });

  it("exam blueprint warnings and task errors", () => {
    const e = fixtureExam();
    e.tasks[2].scoring = "proportional"; e.tasks[2].points = 1;
    e.tasks[0].exercise.points = 3;
    e.tasks.push({ ...e.tasks[0], number: "1" });
    e.essayTopics.reverse();
    e.tasks[6].scoring = "all";
    const issues = exam(e);
    expect(has(issues, /proportional wymaga points ≥ 2/)).toBe(true);
    expect(has(issues, /exercise\.points \(3\) musi równać się points zadania \(1\)/)).toBe(true);
    expect(has(issues, /powtórzony numer zadania/)).toBe(true);
    expect(has(issues, /pierwszy temat musi być argumentacyjny/)).toBe(true);
    expect(has(issues, /drugi temat musi być opowiadaniem/)).toBe(true);
    expect(has(issues, /scoring dozwolone tylko dla zadań ocenianych automatycznie/)).toBe(true);
    expect(has(issues, /suma punktów części I: \d+ \(wymagane 25\)/, "warning")).toBe(true);
    expect(has(issues, /identyfikator „egzamin-testowy-z01” powtarza się/)).toBe(true);
  });

  it("essay file checks", () => {
    const d = fixtureEssay();
    d.modelEssays[0].topicId = "temat-99";
    d.modelEssays[0].scores.jezyk = 7;
    d.modelEssays[0].paragraphs[0].roles = ["zla-rola"];
    d.topics[2].lekturaRule = "wybrana-obowiazkowa";
    d.topics[1].requiredLektura = "nie-ma";
    d.topics[0].prompt += " Twoja praca powinna liczyć co najmniej 200 wyrazów.";
    d.guides[0].id = "poradnik-1";
    const issues = essay(d);
    expect(has(issues, /temat „temat-99” nie istnieje/)).toBe(true);
    expect(has(issues, /scores\.jezyk: oczekiwano liczby całkowitej 0–4/)).toBe(true);
    expect(has(issues, /niedozwolona wartość "zla-rola"/)).toBe(true);
    expect(has(issues, /dozwolone tylko, gdy lekturaRule = „wskazana”/)).toBe(true);
    expect(has(issues, /200 wyrazach/, "warning")).toBe(true);
    expect(has(issues, /oczekiwano wypracowanie-tNN/)).toBe(true);
    const d2 = fixtureEssay();
    d2.modelEssays[0].form = "rozprawka";
    delete d2.topics[2].requiredLektura;
    expect(has(essay(d2), /różni się od formy tematu/)).toBe(true);
    expect(has(essay(d2), /wymagane, gdy lekturaRule = „wskazana”/)).toBe(true);
  });

  it("detects duplicate ids across files", () => {
    const a = fixtureModule();
    const issues = validateAll([
      { path: "x/modules/fixture-modul.json", data: a },
      { path: "y/modules/fixture-modul.json", data: fixtureModule() },
    ]);
    expect(has(issues, /występuje też w x\/modules\/fixture-modul\.json/)).toBe(true);
  });
});
