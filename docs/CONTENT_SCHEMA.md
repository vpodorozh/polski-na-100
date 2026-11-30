# CONTENT_SCHEMA — kontrakt treści (v1)

This document is the **only** contract between the app implementer and the content writers. Writers work in parallel and never talk to each other, so: do not invent fields, do not rename fields, do not change enum values. If something is not described here, it is not allowed.

- Technical parts are in English; all learner-facing content (every string value shown in the UI) is in **Polish**.
- Field names, ids and enum values are ASCII, exactly as written here.
- The implementer puts the TypeScript types from §3–§7 verbatim into `src/content/schema.ts` and writes `src/content/validate.ts` + `tests/content.test.ts` enforcing §8.

## 1. Files and directories

```
src/content/
  modules/<moduleId>.json      kind: "module"   one topic module (theory + exercises [+ lektura profiles])
  wypracowanie.json            kind: "essay"    essay trainer data
  exams/<examId>.json          kind: "exam"     one full mock exam
```

- One writer = one file. File name stem **must equal** the `id` inside the file. Fixed file names are listed in `PLAN.md` §5.
- Encoding UTF-8, no BOM, valid strict JSON (no comments, no trailing commas), 2-space indent.
- Files are loaded statically with `import.meta.glob("./**/*.json", { eager: true })`. No file references another file except through the fixed ids of §4.

## 2. Text conventions

### 2.1 Three string kinds

| Kind | Used for | Allowed markup |
|---|---|---|
| `PlainText` | ids, titles, option labels, accepted answers | none — rendered literally |
| `RichText` | prompts, options, statements, explanations, passages | inline markup + line/paragraph breaks |
| `RichBlock` | theory `body`, `modelAnswer`, essay guides | everything in `RichText` + block markup |

**Inline markup (`RichText` and `RichBlock`):**

| Write | Renders as | Use for |
|---|---|---|
| `**tekst**` | bold | key term, the word "nie" in "który NIE jest" |
| `*tekst*` | italic | titles of works (*Balladyna*), quoted words and example sentences discussed as language material |
| `__tekst__` | underline | the word/phrase the task asks about ("podkreślony wyraz", as in CKE sheets) |
| `\n` (one newline in JSON) | line break | verse lines, lines of dialogue |
| `\n\n` | new paragraph / new stanza | |

**Block markup (`RichBlock` only), each at the start of a line:**

| Write | Renders as |
|---|---|
| `## Tytuł` | sub-heading (only one level) |
| `- element` | bullet list item |
| `1. element` | numbered list item |
| `> tekst` | quotation / example box |
| `\| a \| b \|` rows, second row `\|---\|---\|` | simple table (max 4 columns, no markup nesting besides inline) |

**Forbidden everywhere:** HTML tags, links/URLs inside learner-facing text, images, backticks, nested emphasis (`***x***`), emoji.

**Reserved character sequences** — never use them as literal text: `**`, `__`, `{{`, `}}`, `{,}`, `[[`, `]]`. A single `*`, `_`, `[`, `]`, `{`, `}`, `|` may appear literally only where no markup could be confused (e.g. `[…]` for an omission in a quotation is fine).

### 2.2 Polish typography (mandatory)

- Quotation marks: `„…”` (U+201E, U+201D); nested: `«…»`. Never ASCII `"` inside text (it also needs JSON escaping).
- Dash (myślnik, also in dialogue): `–` (U+2013) with spaces around. Hyphen `-` only inside words (*biało-czerwony*).
- Ellipsis: `…` (U+2026). Omission in a quotation: `[…]`.
- Titles of works: italic via `*…*`, **no** quotation marks: `*Kamienie na szaniec*`. (In exercises that test title spelling inside a pupil's sentence, use `„…”` because that is what a pupil writes by hand.)
- Spelling follows the rules valid from 1 January 2026. Do **not** build an exercise on a case where pre-2026 and post-2026 rules differ (CKE accepts both until 2030); see `RESEARCH.md` §5.

### 2.3 Ids

All ids match `^[a-z0-9]+(-[a-z0-9]+)*$`.

| Thing | Format | Example |
|---|---|---|
| module | file name stem | `skladnia` |
| subtopic | fixed per module in `PLAN.md` §5 | `imieslowowy-rownowaznik` |
| theory card | `<moduleId>-t<NN>` | `skladnia-t03` |
| exercise | `<moduleId>-<NNN>` (3 digits, from 001, no gaps required) | `skladnia-017` |
| question inside a `reading` exercise | `<exerciseId>-q<N>` | `czytanie-ze-zrozumieniem-004-q2` |
| exam | file name stem | `egzamin-probny-1` |
| exam passage | `<examId>-tekst-<N>` | `egzamin-probny-1-tekst-2` |
| exam task exercise | `<examId>-z<NN>` (sub-tasks: `z08a`, `z08b`) | `egzamin-probny-1-z08a` |
| essay topic | `temat-<NN>` (in `wypracowanie.json`), `<examId>-temat-<N>` (in an exam) | `temat-07` |
| model essay | `wzor-<NN>` | `wzor-03` |
| essay guide card | `wypracowanie-t<NN>` | `wypracowanie-t02` |

Ids are **permanent**: learner progress in localStorage is keyed by exercise id. Never reuse or renumber an id after publication.

## 3. Common types

```ts
export type PlainText = string;
export type RichText = string;
export type RichBlock = string;

export type Difficulty = 1 | 2 | 3;
// 1 = recall / direct application (a solid pupil answers at once)
// 2 = exam level (comparable to a typical CKE task)
// 3 = above exam level: traps, two-step reasoning, rare cases

export type Area =
  | "lektury"        // set books
  | "literackie"     // kształcenie literackie i kulturowe (theory, reading, texts of culture)
  | "jezykowe"       // kształcenie językowe
  | "tworzenie";     // tworzenie wypowiedzi

/** Optional material shown ABOVE the prompt of a single exercise. */
export interface Stimulus {
  kind: "tekst" | "wiersz" | "cytat" | "opis_obrazu" | "haslo_slownikowe";
  title?: PlainText;     // e.g. "Fragment utworu", "Plakat teatralny – opis"
  text: RichText;        // for "opis_obrazu": a precise verbal description of a poster / painting / photo
  source?: PlainText;    // e.g. "Adam Mickiewicz, Pan Tadeusz, ks. I"
}

/** A longer text with several tasks attached (reading exercise, exam). */
export interface Passage {
  id?: string;                    // required in exams, omitted in `reading` exercises
  kind: "epika" | "poezja" | "dramat" | "nieliteracki";
  title: PlainText;
  author?: PlainText;
  source?: PlainText;             // bibliographic note, or "Tekst autorski przygotowany na potrzeby aplikacji"
  text: RichText;                 // paragraphs separated by \n\n; verse lines by \n, stanzas by \n\n
  numberParagraphs?: boolean;     // default false; true → UI numbers paragraphs 1., 2., … (needed for "akapit 3" tasks)
  footnotes?: RichText[];         // glossary notes; refer to them in text as plain superscript-free markers: "akcelerator¹" is NOT allowed, write "akcelerator (1)" and footnotes[0] explains it
}
```

`opis_obrazu` replaces real images: content writers cannot ship image files, so texts of culture (plakat, obraz, fotografia, kadr filmowy) are given as a description, exactly as CKE does in sheets for visually impaired pupils. Describe composition, colours, figures, lettering, and anything symbolic — but **not** the interpretation.

### 3.1 Fixed id lists

```ts
export type LekturaId =
  // obowiązkowe VII–VIII (całość)
  | "opowiesc-wigilijna" | "zemsta" | "kamienie-na-szaniec" | "dziady-cz-2" | "maly-ksiaze" | "balladyna"
  // obowiązkowe VII–VIII (krótkie / fragmenty / poezja)
  | "kochanowski-fraszki" | "kochanowski-piesni" | "kochanowski-treny"
  | "reduta-ordona" | "switezianka" | "pan-tadeusz" | "artysta" | "latarnik" | "quo-vadis" | "syzyfowe-prace"
  // obowiązkowe IV–VI (całość)
  | "akademia-pana-kleksa" | "kajko-i-kokosz" | "opowiesci-z-narnii" | "chlopcy-z-placu-broni" | "hobbit"
  // konteksty (wolno się odwołać, treść niesprawdzana)
  | "mity-greckie" | "biblia" | "bajki-krasickiego" | "katarynka" | "w-pustyni-i-w-puszczy" | "mikolajek"
  | "inne";

export type MotifId =
  | "przyjazn" | "milosc" | "rodzina" | "samotnosc"
  | "odwaga-i-bohaterstwo" | "poswiecenie" | "patriotyzm" | "tesknota-za-ojczyzna" | "wolnosc"
  | "wina-i-kara" | "dobro-i-zlo" | "sprawiedliwosc" | "wladza-i-ambicja" | "chciwosc-i-egoizm"
  | "przemiana-bohatera" | "dojrzewanie" | "odpowiedzialnosc" | "wiernosc-zasadom"
  | "marzenia-i-cele" | "nadzieja-i-wytrwalosc" | "pomoc-innym" | "cierpienie-i-strata"
  | "konflikt-i-zgoda" | "podroz" | "nauka-i-szkola" | "sila-wyobrazni-i-ksiazek" | "tradycja-i-obyczaj";
```

Polish display names for both lists live in app code (`src/content/labels.ts`), not in content files.

## 4. Module file (`kind: "module"`)

```ts
export interface ModuleFile {
  schemaVersion: 1;
  kind: "module";
  id: string;                 // = file name stem
  title: PlainText;           // e.g. "Składnia"
  description: PlainText;     // 1–2 sentences for the dashboard
  area: Area;
  order: number;              // fixed in PLAN.md §5
  subtopics: Subtopic[];      // 4–16, ids FIXED in PLAN.md §5; every theory card and exercise points to one
  theory: TheoryCard[];
  exercises: Exercise[];
  lektury?: LekturaProfile[]; // only in lektury-* modules
}

export interface Subtopic { id: string; title: PlainText; }

export interface TheoryCard {
  id: string;                 // <moduleId>-tNN
  subtopic: string;           // one of subtopics[].id
  title: PlainText;
  body: RichBlock;            // 80–220 words; definitions + examples; a "ściąga", not a textbook chapter
  pitfalls?: RichText[];      // 0–4 short "Uwaga, pułapka!" notes (typical exam mistakes)
}

export interface LekturaProfile {
  id: LekturaId;              // never "inne"
  title: PlainText;
  author: PlainText;
  status: "obowiazkowa-calosc" | "obowiazkowa-fragmenty" | "kontekst";
  rodzaj: "epika" | "liryka" | "dramat";
  gatunek: PlainText;         // e.g. "komedia", "ballada", "powieść (literatura faktu)"
  kontekst: RichText;         // 1–3 sentences: time of writing, historical/biographical context useful in an essay
  czasAkcji: PlainText;
  miejsceAkcji: PlainText;
  bohaterowie: { name: PlainText; description: RichText }[];   // 3–10; description 1–2 sentences with traits
  planWydarzen: RichText[];   // 8–15 points, chronological, one sentence each
  problematyka: RichText[];   // 3–6 points
  motifs: {                   // 4–8 entries; this is the "bank argumentów" used by the essay planner
    motif: MotifId;
    argument: RichText;       // a general claim, NOT about the book, e.g. "Prawdziwa przyjaźń wymaga poświęcenia."
    example: RichText;        // the concrete scene/character that illustrates it, 2–3 sentences, factually exact
  }[];
  cytaty?: { text: RichText; comment: RichText }[];  // 0–5, each quotation ≤ 25 words (see §9)
  pulapki: RichText[];        // 2–5 frequent factual mistakes (confused names, invented events)
}
```

## 5. Exercises

### 5.1 Fields common to every exercise

```ts
interface ExerciseBase {
  id: string;
  type: ExerciseType;
  subtopic: string;           // one of the module's subtopics[].id   (in exams: any kebab-case label)
  prompt: RichText;           // the instruction, CKE style: "Oceń prawdziwość…", "Dokończ zdanie…"
  stimulus?: Stimulus;
  explanation: RichText;      // WHY the answer is correct AND why typical wrong answers are wrong; 1–5 sentences. Required for every type except "flashcard".
  hint?: RichText;            // optional nudge shown on request, must not give the answer away
  difficulty: Difficulty;
  tags: string[];             // 1–5 kebab-case tags, free vocabulary, e.g. ["przecinek", "zdanie-podrzedne"]
  lektury?: LekturaId[];      // set whenever the exercise needs knowledge of a set book
  points?: number;            // default 1; integer 1–4; NOT allowed on "open_answer" (computed from rubric) and "flashcard"
  source?: PlainText;         // e.g. "na podstawie arkusza CKE, maj 2026, zad. 16" — only when modelled on a real task
}

export type ExerciseType =
  | "single_choice" | "multiple_choice" | "true_false" | "matching"
  | "fill_blank" | "inline_choice" | "ordering"
  | "find_error" | "insert_punctuation" | "sentence_analysis"
  | "reading" | "open_answer" | "flashcard";

export type Exercise =
  | SingleChoice | MultipleChoice | TrueFalse | Matching
  | FillBlank | InlineChoice | Ordering
  | FindError | InsertPunctuation | SentenceAnalysis
  | Reading | OpenAnswer | Flashcard;
```

**Grading (all auto-graded types):** an exercise is *correct* only if every item in it is correct. The UI still shows per-item feedback. Partial points exist only inside mock exams (§7).

**The app never shuffles** options, statements, columns or gaps — the writer's order is what the learner sees. This lets `explanation` refer to "odpowiedź C". Consequences for writers: spread correct answers evenly over A–D, and follow the "must be scrambled" rules below.

### 5.2 `single_choice` — wybór jednej odpowiedzi

```ts
export interface SingleChoice extends ExerciseBase {
  type: "single_choice";
  options: { id: string; text: RichText }[];  // 3–5 options (4 preferred), ids "A","B","C",… in order
  answer: string;                             // id of the single correct option
}
```

```json
{
  "id": "skladnia-001",
  "type": "single_choice",
  "subtopic": "zdania-wielokrotnie-zlozone",
  "prompt": "Dokończ zdanie. Wybierz właściwą odpowiedź spośród podanych.\n\nWypowiedzenie *Kiedy wróciłam do domu, od razu zadzwoniłam do babci, która czekała na wiadomość* jest zdaniem",
  "options": [
    { "id": "A", "text": "pojedynczym rozwiniętym." },
    { "id": "B", "text": "złożonym współrzędnie." },
    { "id": "C", "text": "złożonym podrzędnie z jednym zdaniem podrzędnym." },
    { "id": "D", "text": "wielokrotnie złożonym." }
  ],
  "answer": "D",
  "explanation": "W wypowiedzeniu są trzy orzeczenia: *wróciłam*, *zadzwoniłam*, *czekała*, a więc trzy zdania składowe. Wypowiedzenie o więcej niż dwóch zdaniach składowych to zdanie wielokrotnie złożone. Odpowiedź C kusi, bo oba zdania poboczne są podrzędne, ale jest ich dwa, nie jedno.",
  "difficulty": 2,
  "tags": ["zdanie-wielokrotnie-zlozone", "liczenie-orzeczen"],
  "source": "na podstawie arkusza CKE, maj 2025, zad. 16"
}
```

### 5.3 `multiple_choice` — kilka poprawnych odpowiedzi

```ts
export interface MultipleChoice extends ExerciseBase {
  type: "multiple_choice";
  options: { id: string; text: RichText }[];  // 4–6 options, ids "A","B",…
  answer: string[];                           // 2 or more ids, fewer than all options, in alphabetical order
}
```

The prompt must say how many answers to pick or "Zaznacz wszystkie poprawne odpowiedzi".

```json
{
  "id": "czesci-mowy-fleksja-014",
  "type": "multiple_choice",
  "subtopic": "imieslowy",
  "prompt": "Które z podanych wyrazów są imiesłowami przysłówkowymi? Zaznacz wszystkie poprawne odpowiedzi.",
  "options": [
    { "id": "A", "text": "czytając" },
    { "id": "B", "text": "przeczytany" },
    { "id": "C", "text": "przeczytawszy" },
    { "id": "D", "text": "czytający" },
    { "id": "E", "text": "czytano" }
  ],
  "answer": ["A", "C"],
  "explanation": "Imiesłowy przysłówkowe są nieodmienne: współczesny kończy się na *-ąc* (*czytając*), uprzedni na *-wszy* lub *-łszy* (*przeczytawszy*). *Przeczytany* i *czytający* to imiesłowy przymiotnikowe (odmieniają się jak przymiotniki), a *czytano* to nieosobowa forma czasownika.",
  "difficulty": 2,
  "tags": ["imieslow-przyslowkowy", "formy-nieosobowe"]
}
```

### 5.4 `true_false` — tabela P/F (jak w arkuszu CKE)

```ts
export interface TrueFalse extends ExerciseBase {
  type: "true_false";
  statements: { text: RichText; answer: boolean }[];  // 2–4 rows; true = P, false = F
}
```

Avoid all-true or all-false sets in more than 1 of 5 exercises.

```json
{
  "id": "slowotworstwo-slownictwo-003",
  "type": "true_false",
  "subtopic": "rodzina-wyrazow",
  "prompt": "Oceń prawdziwość podanych stwierdzeń. Wybierz P, jeśli stwierdzenie jest prawdziwe, albo F – jeśli jest fałszywe.",
  "statements": [
    { "text": "Wyrazy *dom* i *domownik* należą do tej samej rodziny wyrazów.", "answer": true },
    { "text": "W wyrazie *domek* formant pełni tę samą funkcję co formant w wyrazie *pisarz*.", "answer": false }
  ],
  "explanation": "*Dom* i *domownik* mają wspólny rdzeń *dom-*, więc są wyrazami pokrewnymi. W wyrazie *domek* formant *-ek* tworzy zdrobnienie, natomiast w wyrazie *pisarz* formant *-arz* tworzy nazwę wykonawcy czynności – to różne funkcje.",
  "difficulty": 2,
  "tags": ["rodzina-wyrazow", "funkcja-formantu"],
  "source": "na podstawie arkusza CKE, maj 2026, zad. 6"
}
```

### 5.5 `matching` — dobieranie

```ts
export interface Matching extends ExerciseBase {
  type: "matching";
  leftTitle?: PlainText;                       // column header, e.g. "Cytat"
  rightTitle?: PlainText;                      // e.g. "Środek stylistyczny"
  left: { id: string; text: RichText }[];      // 3–6 items, ids "1","2","3",…
  right: { id: string; text: RichText }[];     // left.length to left.length + 2 items (extras are distractors), ids "A","B",…
  answer: Record<string, string>;              // every left id → exactly one right id; a right id may be used at most once
}
```

Scrambling rule: `right` must not be listed in the order of its matching `left` items (i.e. `1→A, 2→B, 3→C…` is forbidden).

```json
{
  "id": "teoria-literatury-021",
  "type": "matching",
  "subtopic": "srodki-stylistyczne",
  "prompt": "Każdemu przykładowi przyporządkuj nazwę środka stylistycznego, który w nim zastosowano. Jedna nazwa nie pasuje do żadnego przykładu.",
  "leftTitle": "Przykład",
  "rightTitle": "Środek stylistyczny",
  "left": [
    { "id": "1", "text": "*Litwo! Ojczyzno moja!*" },
    { "id": "2", "text": "*Wiatr szeptał coś do ucha starym topolom.*" },
    { "id": "3", "text": "*Ojczyzno moja! ty jesteś jak zdrowie*" },
    { "id": "4", "text": "*srebrzysta, cicha noc*" }
  ],
  "right": [
    { "id": "A", "text": "epitet" },
    { "id": "B", "text": "porównanie" },
    { "id": "C", "text": "wyraz dźwiękonaśladowczy" },
    { "id": "D", "text": "apostrofa" },
    { "id": "E", "text": "uosobienie" }
  ],
  "answer": { "1": "D", "2": "E", "3": "B", "4": "A" },
  "explanation": "Bezpośredni, uroczysty zwrot do ojczyzny to apostrofa. Wiatr, który *szepcze do ucha*, otrzymuje cechy ludzkie – to uosobienie. Słowo *jak* wprowadza porównanie. Określenia rzeczownika *noc* to epitety. Wyrazu dźwiękonaśladowczego nie ma w żadnym przykładzie (*szeptał* nazywa czynność, ale tu ważniejsze jest nadanie wiatrowi cech człowieka).",
  "difficulty": 1,
  "tags": ["apostrofa", "uosobienie", "porownanie", "epitet"],
  "lektury": ["pan-tadeusz"]
}
```

### 5.6 `fill_blank` — luka z wpisywaniem tekstu

```ts
export interface FillBlank extends ExerciseBase {
  type: "fill_blank";
  text: RichText;                 // contains gap markers {{1}}, {{2}}, … (each id exactly once, numbered from 1 in reading order)
  blanks: {
    id: string;                   // "1", "2", … — matches the marker
    accepted: PlainText[];        // 1–8 accepted answers; accepted[0] is the model answer shown in feedback
    placeholder?: PlainText;      // optional hint inside the empty input, e.g. "imiesłów"
  }[];
  caseSensitive?: boolean;        // default false; true only when capitalisation is what is being tested
}
```

**Answer matching (exact algorithm).** Both the learner's input and each `accepted` entry are normalised, then compared for equality:

1. Unicode NFC; replace non-breaking spaces with spaces; replace `’` with `'`.
2. Trim; collapse runs of whitespace to one space.
3. Remove one trailing `.` or `,` if present.
4. If `caseSensitive` is not `true`: lower-case with Polish locale.
5. **Diacritics are never ignored**: `wrociwszy` ≠ `wróciwszy`. (If the input differs from an accepted answer only by diacritics, the UI says "Prawie – sprawdź polskie znaki" and counts it as wrong.)

Writers must therefore list every legitimately correct variant in `accepted` (synonymous forms, alternative word order). If more than ~6 variants are plausible, the task is too open — use `open_answer` instead.

```json
{
  "id": "skladnia-022",
  "type": "fill_blank",
  "subtopic": "imieslowowy-rownowaznik",
  "prompt": "Przekształć zdania tak, aby zachować ich sens. W każdą lukę wpisz jeden wyraz – odpowiedni imiesłów.",
  "text": "*Gdy wróciła do domu, odrobiła lekcje.* → {{1}} do domu, odrobiła lekcje.\n\n*Uczeń, który czyta książkę, nie słyszy dzwonka.* → Uczeń {{2}} książkę nie słyszy dzwonka.",
  "blanks": [
    { "id": "1", "accepted": ["Wróciwszy"], "placeholder": "imiesłów" },
    { "id": "2", "accepted": ["czytający"], "placeholder": "imiesłów" }
  ],
  "explanation": "Czynność *wróciła* jest wcześniejsza niż *odrobiła*, dlatego potrzebny jest imiesłów przysłówkowy uprzedni: *wróciwszy*. Imiesłów współczesny *wracając* zmieniłby sens (odrabiałaby lekcje w drodze). Zdanie podrzędne przydawkowe *który czyta* zastępujemy imiesłowem przymiotnikowym czynnym *czytający*.",
  "difficulty": 3,
  "tags": ["imieslow-uprzedni", "przeksztalcanie-zdan"]
}
```

### 5.7 `inline_choice` — wybór formy w zdaniu (lista rozwijana)

```ts
export interface InlineChoice extends ExerciseBase {
  type: "inline_choice";
  text: RichText;                 // gap markers {{1}}, {{2}}, … as in fill_blank
  gaps: {
    id: string;                   // "1", "2", …
    options: PlainText[];         // 2–4 options, shown in this order
    answer: PlainText;            // must be exactly equal to one element of options
  }[];
}
```

A gap may replace a whole word, part of a word (`g{{1}}ra`) or a punctuation slot (options `","` and `"–"`, or `","` and `"(brak znaku)"`). The correct option must not always be first.

```json
{
  "id": "ortografia-interpunkcja-008",
  "type": "inline_choice",
  "subtopic": "pisownia-laczna-i-rozdzielna",
  "prompt": "Wybierz poprawny zapis w każdym miejscu.",
  "text": "{{1}} nie wiedziałem, co odpowiedzieć, więc {{2}} zmieniłem temat. Chętnie {{3}} z wami do kina, ale muszę się uczyć.",
  "gaps": [
    { "id": "1", "options": ["Naprawdę", "Na prawdę"], "answer": "Naprawdę" },
    { "id": "2", "options": ["odrazu", "od razu"], "answer": "od razu" },
    { "id": "3", "options": ["poszedł bym", "poszedłbym"], "answer": "poszedłbym" }
  ],
  "explanation": "*Naprawdę* (= rzeczywiście) piszemy łącznie. *Od razu* to wyrażenie przyimkowe – zawsze rozdzielnie, podobnie jak *na pewno*, *w ogóle*, *po prostu*. Cząstkę *-bym* z osobową formą czasownika piszemy łącznie: *poszedłbym*.",
  "difficulty": 2,
  "tags": ["wyrazenia-przyimkowe", "by-z-czasownikami"]
}
```

### 5.8 `ordering` — przeciągnij w odpowiedniej kolejności

```ts
export interface Ordering extends ExerciseBase {
  type: "ordering";
  items: { id: string; text: RichText }[];   // 4–7 items, ids "a","b","c",… ; listed in the SCRAMBLED order shown to the learner
  answer: string[];                          // all item ids in the correct order
}
```

Scrambling rule: the order of `items` must differ from `answer`. Use for: events of a plot, parts of an argument (teza → argument → przykład → wniosek), paragraphs of a text, steps of a transformation. There must be exactly one defensible order.

```json
{
  "id": "lektury-dramat-031",
  "type": "ordering",
  "subtopic": "balladyna",
  "prompt": "Uporządkuj wydarzenia z *Balladyny* w kolejności, w jakiej następują w utworze.",
  "items": [
    { "id": "a", "text": "Balladyna zabija Alinę w lesie." },
    { "id": "b", "text": "Balladyna ginie od uderzenia pioruna." },
    { "id": "c", "text": "Kirkor prosi Pustelnika o radę w sprawie wyboru żony." },
    { "id": "d", "text": "W czasie uczty Balladyna wypiera się własnej matki." },
    { "id": "e", "text": "Kirkor trafia do chaty Wdowy i poznaje jej córki." }
  ],
  "answer": ["c", "e", "a", "d", "b"],
  "explanation": "Akcję rozpoczyna rozmowa Kirkora z Pustelnikiem. Potem Kirkor trafia do chaty Wdowy, gdzie o jego rękę rywalizują siostry – w czasie zbierania malin Balladyna zabija Alinę. Już jako pani zamku wypiera się matki, a na końcu, jako królowa, sama wydaje na siebie wyroki i ginie od pioruna.",
  "difficulty": 1,
  "tags": ["kolejnosc-zdarzen"],
  "lektury": ["balladyna"]
}
```

### 5.9 `find_error` — znajdź błąd

```ts
export interface FindError extends ExerciseBase {
  type: "find_error";
  text: RichText;               // contains 1–5 error markers  [[błędny zapis|poprawny zapis]]
  showErrorCount?: boolean;     // default true → UI shows "Liczba błędów: N"
}
```

**Semantics.** The UI strips the markers and shows only the *wrong* variant. The text is split into clickable tokens at whitespace; a marked span is always exactly one token even if it contains spaces. Punctuation adjacent to a token belongs to that token. The learner clicks the tokens believed to be wrong; the exercise is correct iff the clicked set equals the marked set. Feedback shows each marked span with its correction.

Rules: `[[`…`|`…`]]` must contain exactly one `|`; both sides non-empty and different; no inline markup inside the marker; no marker inside `**`/`*`/`__`. Each marker must cover whole words. Errors may be orthographic, inflectional, lexical, phraseological or factual (e.g. a wrong name of a character) — say which kind in the prompt.

```json
{
  "id": "ortografia-interpunkcja-019",
  "type": "find_error",
  "subtopic": "bledy-w-wypracowaniu",
  "prompt": "W zdaniu z uczniowskiego wypracowania są trzy błędy ortograficzne lub językowe. Zaznacz błędnie zapisane fragmenty.",
  "text": "Bohaterowie „[[Kamieni na Szaniec|Kamieni na szaniec]]” [[napewno|na pewno]] nie chcieli ginąć, ale uważali, że muszą [[wziąść|wziąć]] udział w walce o wolność.",
  "explanation": "W tytułach utworów wielką literą piszemy tylko pierwszy wyraz (i nazwy własne), dlatego *Kamienie na szaniec*. *Na pewno* to wyrażenie przyimkowe pisane rozdzielnie. Poprawny bezokolicznik to *wziąć* – forma *wziąść* jest częstym błędem.",
  "difficulty": 2,
  "tags": ["wielka-litera-w-tytulach", "wyrazenia-przyimkowe", "blad-fleksyjny"],
  "lektury": ["kamienie-na-szaniec"]
}
```

### 5.10 `insert_punctuation` — wstaw brakujące przecinki

Modelled on the CKE task that appeared in both 2025 and 2026 (success rate 23% and 64%).

```ts
export interface InsertPunctuation extends ExerciseBase {
  type: "insert_punctuation";
  text: PlainText;              // NO inline markup. Missing commas are marked with {,} directly after a word.
}
```

**Semantics.** The UI removes every `{,}` and shows the text. Between every two neighbouring words where there is no punctuation mark already, there is a clickable slot; clicking toggles a comma. Commas written normally in `text` are shown and are not clickable. Correct iff the set of toggled slots equals the set of `{,}` positions. 1–5 markers per exercise (3 is the CKE standard — then say "Brakuje trzech przecinków" in the prompt).

Rules: `{,}` must follow a word character immediately and be followed by a space. The text must contain at least 3 times as many empty slots as markers. Every comma that is *optional* under Polish rules must be either written as a normal comma or avoided altogether — never left as a possible "extra" correct slot.

```json
{
  "id": "ortografia-interpunkcja-027",
  "type": "insert_punctuation",
  "subtopic": "przecinek-w-zdaniu-zlozonym",
  "prompt": "W poniższym tekście brakuje trzech przecinków. Uzupełnij zapis tak, aby był zgodny z zasadami interpunkcji.",
  "text": "Kupując bilet przez internet{,} możesz zaoszczędzić czas{,} który zwykle tracisz w kolejce. Nie wiem jednak{,} czy wszyscy o tym pamiętają.",
  "explanation": "Imiesłowowy równoważnik zdania (*Kupując bilet przez internet*) zawsze oddzielamy przecinkiem. Przecinek stawiamy też przed zdaniem podrzędnym zaczynającym się od *który* oraz przed zdaniem podrzędnym wprowadzonym przez *czy*. Uwaga na miejsce trzeciego przecinka: stoi on przed *czy*, a nie przed *jednak*.",
  "difficulty": 2,
  "tags": ["przecinek", "imieslowowy-rownowaznik-zdania", "zdanie-podrzedne"],
  "source": "na podstawie arkusza CKE, maj 2026, zad. 7"
}
```

### 5.11 `sentence_analysis` — analiza zdania (przypisz etykiety)

```ts
export interface SentenceAnalysis extends ExerciseBase {
  type: "sentence_analysis";
  labels: PlainText[];                                  // 3–8 labels offered for every active segment, in display order
  segments: { text: PlainText; label: PlainText | null }[];
  // 2–12 segments. Joined with single spaces they form the full sentence (punctuation stays attached to a segment's text).
  // label = one of labels → the learner must assign it;  label = null → the segment is shown greyed out and is not asked.
}
```

At least 2 segments must have a non-null label. Typical uses: części zdania (`podmiot`, `orzeczenie`, `przydawka`, `dopełnienie`, `okolicznik`), części mowy, type of each clause in a multi-clause sentence (segments = clauses; labels such as `zdanie nadrzędne`, `zdanie podrzędne przydawkowe`, `zdanie współrzędne`), type of związek wyrazów. A label may be used for several segments or for none.

```json
{
  "id": "skladnia-009",
  "type": "sentence_analysis",
  "subtopic": "czesci-zdania",
  "prompt": "Określ, jaką funkcję składniową pełni każda część wypowiedzenia.",
  "labels": ["podmiot", "orzeczenie", "przydawka", "dopełnienie", "okolicznik"],
  "segments": [
    { "text": "Kształt", "label": "podmiot" },
    { "text": "przyszłości", "label": "przydawka" },
    { "text": "zależy", "label": "orzeczenie" },
    { "text": "od was.", "label": "dopełnienie" }
  ],
  "explanation": "Orzeczeniem jest czasownik *zależy*. Podmiot odpowiada na pytanie *co zależy?* – *kształt*. Wyraz *przyszłości* określa rzeczownik (*kształt czego?*), więc jest przydawką, choć stoi w dopełniaczu – to typowa pułapka. *Od was* odpowiada na pytanie przypadka zależnego (*od kogo?*) i określa czasownik, jest więc dopełnieniem.",
  "difficulty": 3,
  "tags": ["przydawka-rzeczowna", "dopelnienie"],
  "source": "na podstawie arkusza CKE, maj 2026, zad. 16"
}
```

### 5.12 `reading` — tekst + wiązka zadań

```ts
export interface Reading extends ExerciseBase {
  type: "reading";
  passage: Passage;                 // 150–450 words (poem: 8–40 lines)
  questions: SubExercise[];         // 3–7 questions
}
export type SubExercise = Exclude<Exercise, Reading | Flashcard>;
```

- The parent's `prompt` is the lead-in, normally `"Przeczytaj tekst i wykonaj zadania."`. The parent's `explanation` is a 1–2 sentence summary of the text's main idea. Parent `difficulty` = the highest difficulty among its questions. Parent `points` is not allowed.
- Every question is a complete exercise object with all common fields (own `id` `<parentId>-qN`, `subtopic`, `explanation`, `difficulty`, `tags`).
- Mix closed and open questions like CKE does: at least one `open_answer` per reading exercise, at least one question on language (vocabulary, syntax, style) when the text allows.
- Progress and spaced repetition are tracked per question; a question in review is always shown together with its passage.

```json
{
  "id": "czytanie-ze-zrozumieniem-004",
  "type": "reading",
  "subtopic": "temat-i-glowna-mysl",
  "prompt": "Przeczytaj tekst i wykonaj zadania.",
  "passage": {
    "kind": "nieliteracki",
    "title": "Po co nam sen?",
    "source": "Tekst autorski przygotowany na potrzeby aplikacji",
    "numberParagraphs": true,
    "text": "Jeszcze sto lat temu sądzono, że śpiący mózg po prostu się wyłącza. Dziś wiemy, że nocą pracuje on niemal tak intensywnie jak w dzień, tylko zajmuje się czymś innym: porządkuje to, czego nauczyliśmy się w ciągu dnia.\n\nBadacze porównują ten proces do pracy bibliotekarza, który po zamknięciu czytelni odkłada książki na właściwe półki. Informacje ważne trafiają do pamięci trwałej, a nieistotne są usuwane. Dlatego uczeń, który zarwał noc przed sprawdzianem, często pamięta mniej niż ten, który uczył się krócej, ale się wyspał.\n\nMoim zdaniem szkoła powinna mówić o tym znacznie częściej. Uczymy młodych ludzi, jak rozwiązywać równania, a nie uczymy ich, jak dbać o narząd, którym te równania rozwiązują."
  },
  "questions": [
    {
      "id": "czytanie-ze-zrozumieniem-004-q1",
      "type": "true_false",
      "subtopic": "fakt-i-opinia",
      "prompt": "Oceń prawdziwość podanych stwierdzeń. Wybierz P, jeśli stwierdzenie jest prawdziwe, albo F – jeśli jest fałszywe.",
      "statements": [
        { "text": "Akapit 2. zawiera wyłącznie opinie autora.", "answer": false },
        { "text": "W akapicie 3. autor formułuje opinię i ją uzasadnia.", "answer": true }
      ],
      "explanation": "Akapit 2. przedstawia ustalenia badaczy, czyli informacje o faktach, zilustrowane porównaniem. W akapicie 3. sygnałem opinii jest zwrot *moim zdaniem*, a drugie zdanie akapitu stanowi jej uzasadnienie.",
      "difficulty": 2,
      "tags": ["fakt-i-opinia"]
    },
    {
      "id": "czytanie-ze-zrozumieniem-004-q2",
      "type": "open_answer",
      "subtopic": "relacje-miedzy-akapitami",
      "prompt": "Wyjaśnij, jaki związek zachodzi między treścią akapitów 1. i 2.",
      "modelAnswer": "W akapicie 1. autor stwierdza, że mózg podczas snu porządkuje zdobytą wiedzę, a w akapicie 2. wyjaśnia, na czym to porządkowanie polega, i podaje przykład jego skutków.",
      "rubric": [
        { "text": "Wskazałam, co łączy oba akapity (akapit 2. rozwija, wyjaśnia lub ilustruje myśl z akapitu 1.), a nie tylko streściłam każdy z nich osobno.", "points": 1 }
      ],
      "explanation": "W zadaniach o związku między akapitami trzeba nazwać relację: rozwinięcie, wyjaśnienie, przykład, przeciwstawienie, wniosek. Samo streszczenie obu akapitów nie jest odpowiedzią na pytanie.",
      "difficulty": 2,
      "tags": ["zwiazek-akapitow"],
      "source": "na podstawie arkusza CKE, maj 2026, zad. 14"
    },
    {
      "id": "czytanie-ze-zrozumieniem-004-q3",
      "type": "single_choice",
      "subtopic": "srodki-jezykowe-w-tekscie",
      "prompt": "Porównanie pracy mózgu do pracy bibliotekarza służy w tekście przede wszystkim",
      "options": [
        { "id": "A", "text": "ośmieszeniu dawnych poglądów na temat snu." },
        { "id": "B", "text": "przystępnemu wyjaśnieniu złożonego zjawiska." },
        { "id": "C", "text": "zachęceniu czytelników do korzystania z bibliotek." },
        { "id": "D", "text": "wyrażeniu osobistych emocji autora." }
      ],
      "answer": "B",
      "explanation": "Tekst popularnonaukowy tłumaczy trudne zagadnienia w sposób zrozumiały dla niespecjalisty – obrazowe porównanie do czynności znanej z codzienności temu właśnie służy.",
      "difficulty": 1,
      "tags": ["funkcja-porownania", "styl-popularnonaukowy"]
    }
  ],
  "explanation": "Tekst wyjaśnia, że sen służy utrwalaniu wiedzy, i kończy się opinią autora, że szkoła powinna o tym uczyć.",
  "difficulty": 2,
  "tags": ["tekst-popularnonaukowy"]
}
```

### 5.13 `open_answer` — krótka odpowiedź z samooceną

No AI grading: the learner writes an answer, then sees `modelAnswer` and ticks the rubric lines that her answer fulfils.

```ts
export interface OpenAnswer extends ExerciseBase {
  type: "open_answer";
  modelAnswer: RichBlock;                      // a full-mark answer exactly as a pupil could write it
  rubric: { text: RichText; points: number }[]; // 1–5 lines; each line = one checkable condition worth 1 or 2 points
  altAnswers?: RichText[];                     // 0–3 other acceptable answers / other valid choices of set book
  minWords?: number;                           // optional lower bound shown with a word counter (e.g. 40 for an announcement)
}
```

- Maximum points = sum of `rubric[].points` (1–4, as CKE). `points` must **not** be set on the exercise.
- Rubric lines are written in the first person feminine singular, as a self-check: *„Podałam tytuł lektury i imię bohatera.”* Each line must be verifiable by a 14-year-old comparing her text with the model answer (no "odpowiedź jest dobra").
- Self-grade result: fraction = ticked points / max points. The exercise counts as *correct* iff fraction ≥ 0.75.
- This type also carries the functional forms **ogłoszenie** and **zaproszenie** (0–3 points, rubric below).

```json
{
  "id": "tworzenie-wypowiedzi-034",
  "type": "open_answer",
  "subtopic": "ogloszenie",
  "prompt": "Zredaguj ogłoszenie o spotkaniu szkolnego klubu dyskusyjnego, którego tematem będzie *Czy lektury szkolne są nadal aktualne?*. Zachęć do udziału w spotkaniu, używając dwóch argumentów, z których co najmniej jeden będzie nawiązywał do tematyki spotkania.\n\nUwaga: w ocenie wypowiedzi będzie brana pod uwagę poprawność językowa, ortograficzna i interpunkcyjna.",
  "modelAnswer": "**OGŁOSZENIE**\n\nUczniowie klas siódmych i ósmych!\n\nW czwartek 14 stycznia o godz. 15.00 w bibliotece szkolnej odbędzie się spotkanie klubu dyskusyjnego. Porozmawiamy o tym, czy lektury szkolne są nadal aktualne.\n\nWarto przyjść, ponieważ wspólnie sprawdzimy, czy problemy bohaterów *Balladyny* albo *Kamieni na szaniec* dotyczą także nas – a to przyda się każdemu przed egzaminem. Poza tym udział w dyskusji to świetna okazja, aby nauczyć się przekonującego argumentowania.\n\nSamorząd Uczniowski",
  "rubric": [
    { "text": "Moje ogłoszenie zawiera wszystkie pięć elementów: kto ogłasza, do kogo się zwraca, co ogłasza, kiedy i gdzie odbędzie się wydarzenie.", "points": 1 },
    { "text": "Użyłam dwóch różnych argumentów zachęcających do udziału, a co najmniej jeden z nich nawiązuje do tematu spotkania (aktualność lektur).", "points": 1 },
    { "text": "W całym tekście mam łącznie nie więcej niż dwa błędy językowe, ortograficzne i interpunkcyjne (sprawdziłam m.in. przecinki przed *że*, *który*, *ponieważ*, *aby*).", "points": 1 }
  ],
  "explanation": "W arkuszu CKE ogłoszenie jest warte 3 punkty: 2 za treść i formę (pięć elementów oraz dwa argumenty) i 1 za poprawność. Najczęstsze straty to brak nadawcy lub adresata, tylko jeden argument oraz więcej niż dwa błędy – w 2026 roku punkt za poprawność zdobyło zaledwie 29% zdających.",
  "difficulty": 2,
  "tags": ["ogloszenie", "argumentowanie"],
  "minWords": 40,
  "source": "na podstawie arkusza CKE, maj 2026, zad. 17"
}
```

### 5.14 `flashcard` — fiszka

```ts
export interface Flashcard extends Omit<ExerciseBase, "explanation" | "points"> {
  type: "flashcard";
  // `prompt` is the FRONT of the card (a term or a question).
  back: RichBlock;              // the BACK: definition + example, ≤ 60 words
}
```

The learner flips the card and rates herself "Umiem" / "Jeszcze nie" (counted as correct / wrong). Max 15% of a module's exercises may be flashcards.

```json
{
  "id": "teoria-literatury-040",
  "type": "flashcard",
  "subtopic": "gatunki-liryczne",
  "prompt": "Tren – co to za gatunek i z którą lekturą obowiązkową się wiąże?",
  "back": "Utwór liryczny o charakterze żałobnym: wyraża żal po zmarłym, wspomina go i chwali jego zalety.\n\n> Jan Kochanowski, *Treny* – cykl napisany po śmierci córki Urszulki; na egzaminie obowiązują **treny VII i VIII**.",
  "difficulty": 1,
  "tags": ["tren", "gatunki"],
  "lektury": ["kochanowski-treny"]
}
```

## 6. Essay file (`wypracowanie.json`, `kind: "essay"`)

```ts
export type EssayForm = "rozprawka" | "przemowienie" | "opowiadanie";

export interface EssayFile {
  schemaVersion: 1;
  kind: "essay";
  id: "wypracowanie";
  title: PlainText;
  description: PlainText;
  guides: EssayGuide[];            // 10–14 cards: one "how to" per form + criteria explained + typical mistakes
  topics: EssayTopic[];            // 24–30
  modelEssays: ModelEssay[];       // 9–12
  phraseBank: PhraseGroup[];       // 8–14 groups
}

export interface EssayGuide {
  id: string;                      // wypracowanie-tNN
  form: EssayForm | "wszystkie";
  title: PlainText;
  body: RichBlock;                 // 120–300 words
  pitfalls?: RichText[];
}

export interface EssayTopic {
  id: string;                      // temat-NN  (in exams: <examId>-temat-N)
  form: EssayForm;
  prompt: RichText;                // full CKE-style wording, WITHOUT the sentence about 200 words (the app adds it)
  requirements: RichText[];        // 2–5 "elementy polecenia" the learner ticks for criterion 1, first person:
                                   // e.g. "Napisałam przemówienie (zwrot do adresatów, bezpośrednie zwroty w tekście).",
                                   //      "Odwołałam się do lektury obowiązkowej.", "Odwołałam się do innego utworu literackiego."
  lekturaRule: "wybrana-obowiazkowa" | "wskazana";
  requiredLektura?: LekturaId;     // required iff lekturaRule = "wskazana"
  needsSecondWork: boolean;        // true when the topic says "oraz do innego utworu literackiego"
  motifs: MotifId[];               // 1–3; the planner uses them to suggest arguments from LekturaProfile.motifs
  suggestedLektury: { lektura: LekturaId; why: RichText }[];   // 3–5 good choices with a one-sentence reason
  planHints: RichText[];           // 3–6 hints: possible thesis / arguments (argumentative) or plot ideas and required elements (story)
  difficulty: Difficulty;
  source?: PlainText;              // e.g. "arkusz CKE, maj 2025" (only for real topics, quoted exactly) — otherwise omit
}

export type ParagraphRole =
  // argumentative forms
  | "zwrot-do-adresatow" | "wstep" | "teza" | "argument" | "przyklad" | "wniosek-czastkowy"
  | "kontrargument" | "zakonczenie" | "apel"
  // story
  | "zawiazanie-akcji" | "opis" | "charakterystyka-bohatera" | "dialog" | "monolog" | "retrospekcja"
  | "rozwoj-akcji" | "zwrot-akcji" | "punkt-kulminacyjny" | "rozwiazanie-akcji" | "puenta";

export interface EssayScores {     // CKE criteria, integers within the given ranges
  realizacjaTematu: number;        // 0–2
  elementy: number;                // 0–5  (twórcze for a story, retoryczne otherwise)
  kompetencjeLiterackie: number;   // 0–2
  kompozycja: number;              // 0–2
  styl: number;                    // 0–2
  jezyk: number;                   // 0–4
  ortografia: number;              // 0–2
  interpunkcja: number;            // 0–1
}

export interface ModelEssay {
  id: string;                      // wzor-NN
  topicId: string;                 // an existing topics[].id
  form: EssayForm;
  level: "wzorcowe" | "przecietne";  // "przecietne" = a deliberately flawed essay used for "oceń tę pracę" practice
  paragraphs: {
    text: RichText;                // one graphical paragraph; in a story a dialogue exchange may use \n between lines
    roles: ParagraphRole[];        // 1–3 roles this paragraph plays
    note?: RichText;               // examiner-style margin comment: what is good / what is wrong here
  }[];
  scores: EssayScores;             // "wzorcowe": total 18–20; "przecietne": total 9–14
  commentary: RichBlock;           // why these scores, criterion by criterion; for "przecietne": how to fix it
}

export interface PhraseGroup {
  id: string;                      // kebab-case
  form: EssayForm | "wszystkie";
  title: PlainText;                // e.g. "Wprowadzanie argumentu", "Wniosek cząstkowy", "Zwroty do słuchaczy", "Nazywanie emocji w opowiadaniu"
  phrases: PlainText[];            // 5–12
}
```

Rules: every `wzorcowe` essay has 220–320 words (app counting rule, §8.4); essays contain **no** spelling/punctuation errors unless `level` is `przecietne` and the error is described in a `note`. Each form has ≥ 3 `wzorcowe` and ≥ 1 `przecietne` essay. Every factual statement about a set book must be exact.

Example topic and (abridged — real ones are complete) model essay:

```json
{
  "id": "temat-03",
  "form": "przemowienie",
  "prompt": "Napisz przemówienie skierowane do swoich rówieśników, w którym przekonasz ich, że warto przyznawać się do błędów. W argumentacji odwołaj się do wybranej lektury obowiązkowej oraz do innego utworu literackiego.",
  "requirements": [
    "Napisałam przemówienie: jest zwrot do adresatów i bezpośrednie zwroty do słuchaczy w tekście.",
    "Przekonuję, że warto przyznawać się do błędów – cała praca dotyczy tego problemu.",
    "Odwołałam się do wybranej lektury obowiązkowej.",
    "Odwołałam się do innego utworu literackiego."
  ],
  "lekturaRule": "wybrana-obowiazkowa",
  "needsSecondWork": true,
  "motifs": ["wina-i-kara", "przemiana-bohatera", "odpowiedzialnosc"],
  "suggestedLektury": [
    { "lektura": "opowiesc-wigilijna", "why": "Scrooge dostrzega swoje błędy i dzięki temu zmienia życie – przykład na korzyści z przyznania się do winy." },
    { "lektura": "pan-tadeusz", "why": "Jacek Soplica wyznaje winy w spowiedzi i odkupuje je służbą ojczyźnie." },
    { "lektura": "balladyna", "why": "Kontrprzykład: Balladyna ukrywa zbrodnię, a każde kłamstwo pociąga za sobą następną." }
  ],
  "planHints": [
    "Teza jest podana w temacie – nie zmieniaj jej, tylko ją uzasadnij.",
    "Argument 1: przyznanie się do błędu jest początkiem zmiany na lepsze (przykład: Scrooge).",
    "Argument 2: ukrywanie winy prowadzi do kolejnych złych czynów (przykład: Balladyna).",
    "Po każdym przykładzie dopisz wniosek cząstkowy, a w zakończeniu – apel do słuchaczy."
  ],
  "difficulty": 2
}
```

```json
{
  "id": "wzor-03",
  "topicId": "temat-03",
  "form": "przemowienie",
  "level": "wzorcowe",
  "paragraphs": [
    { "text": "Koleżanki i Koledzy!", "roles": ["zwrot-do-adresatow"] },
    { "text": "Kto z Was choć raz nie zrzucił winy na młodszego brata albo na zepsuty budzik? Każdemu z nas zdarza się popełniać błędy, ale tylko niektórzy mają odwagę powiedzieć: „To moja wina”. Chcę Was dziś przekonać, że właśnie ta odwaga się opłaca.", "roles": ["wstep", "teza"], "note": "Pytanie retoryczne i przykład z życia rówieśników – wstęp od razu nawiązuje kontakt ze słuchaczami." },
    { "text": "Po pierwsze, przyznanie się do błędu jest początkiem zmiany na lepsze. Przypomnijcie sobie Ebenezera Scrooge’a z *Opowieści wigilijnej* Charlesa Dickensa. […]", "roles": ["argument", "przyklad", "wniosek-czastkowy"], "note": "Najpierw argument (zdanie ogólne), potem przykład z lektury, na końcu wniosek." }
  ],
  "scores": { "realizacjaTematu": 2, "elementy": 5, "kompetencjeLiterackie": 2, "kompozycja": 2, "styl": 2, "jezyk": 4, "ortografia": 2, "interpunkcja": 1 },
  "commentary": "## Dlaczego 20 punktów?\n\n- **Realizacja tematu:** forma przemówienia jest zachowana od pierwszego do ostatniego akapitu […]"
}
```

## 7. Mock exam file (`kind: "exam"`)

```ts
export interface ExamFile {
  schemaVersion: 1;
  kind: "exam";
  id: string;                      // egzamin-probny-N
  title: PlainText;                // e.g. "Egzamin próbny nr 1"
  description: PlainText;
  durationMinutes: 150;
  passages: [Passage, Passage];    // [0] literary (epika | poezja | dramat), [1] kind "nieliteracki"; both with `id`; together ≤ 1000 words
  tasks: ExamTask[];               // part I: 16–20 tasks, 25 points in total
  essayTopics: [EssayTopic, EssayTopic];  // part II: [0] argumentative (rozprawka | przemowienie), [1] opowiadanie; 20 points
}

export interface ExamTask {
  number: string;                  // "1", "2", … or sub-tasks "8.1", "8.2" (sub-tasks of one number are consecutive)
  passageId?: string;              // set when the task refers to one of the two passages
  points: number;                  // 1–4
  scoring?: "all" | "proportional";  // auto-graded tasks only; default "all"
  exercise: SubExercise;           // any type except "reading" and "flashcard"
}
```

**Scoring.**
- Auto-graded task, `scoring: "all"`: full `points` if everything is correct, else 0.
- `scoring: "proportional"` (only when `points` ≥ 2): `floor(points × correctItems / totalItems)`, where items = statements / left items / blanks / gaps / labelled segments / (for `multiple_choice`, `find_error`, `insert_punctuation`: 1 item — proportional is not allowed for these, nor for `single_choice` and `ordering`).
- `open_answer`: sum of ticked rubric points; the rubric sum must equal `points`.
- For non-open exercises `exercise.points`, if present, must equal `points`.
- Essay: self-assessed with the 8 CKE criteria (20 points), including the automatic rules (≤ 180 words → criteria 4–8 = 0; criterion 1 = 0 → everything 0).

**Blueprint constraints (validated):**
- Σ `tasks[].points` = 25; points on `open_answer` + `fill_blank` + `insert_punctuation` tasks together = 12–16 (≈ 50–64%, as in CKE sheets).
- Tasks attached to passage [0] come first, then tasks attached to passage [1]; tasks without `passageId` may appear anywhere.
- Must contain: ≥ 2 `true_false`, ≥ 3 `single_choice`, ≥ 1 `matching`, ≥ 1 `insert_punctuation`, ≥ 3 tasks from the language area (subtopic labels starting with `jezyk-`), ≥ 2 tasks requiring knowledge of a set book other than the passage (`exercise.lektury` set), exactly 1 functional form (ogłoszenie or zaproszenie, 3 points, `open_answer`, subtopic `forma-uzytkowa`), ≥ 1 task with a `stimulus` of kind `opis_obrazu`.
- In an exam, `exercise.subtopic` uses these prefixes: `czytanie-…`, `lektura-…`, `jezyk-…`, `tworzenie-…`, `forma-uzytkowa`.

Abridged example (two tasks shown):

```json
{
  "schemaVersion": 1,
  "kind": "exam",
  "id": "egzamin-probny-1",
  "title": "Egzamin próbny nr 1",
  "description": "Pełny arkusz: fragment noweli i tekst popularnonaukowy, 18 zadań, wypracowanie.",
  "durationMinutes": 150,
  "passages": [
    { "id": "egzamin-probny-1-tekst-1", "kind": "epika", "title": "Latarnik (fragment)", "author": "Henryk Sienkiewicz", "source": "Henryk Sienkiewicz, Latarnik", "text": "…" },
    { "id": "egzamin-probny-1-tekst-2", "kind": "nieliteracki", "title": "Czy da się zatęsknić za miejscem, którego się nie zna?", "source": "Tekst autorski przygotowany na potrzeby aplikacji", "numberParagraphs": true, "text": "…" }
  ],
  "tasks": [
    {
      "number": "1",
      "passageId": "egzamin-probny-1-tekst-1",
      "points": 1,
      "exercise": {
        "id": "egzamin-probny-1-z01",
        "type": "true_false",
        "subtopic": "czytanie-tekst-literacki",
        "prompt": "Na podstawie przytoczonego fragmentu *Latarnika* oceń prawdziwość podanych stwierdzeń. Wybierz P, jeśli stwierdzenie jest prawdziwe, albo F – jeśli jest fałszywe.",
        "statements": [
          { "text": "Skawiński od początku rozpoznał, w jakim języku napisana jest książka.", "answer": true },
          { "text": "Lektura sprawiła, że bohater sumienniej wykonywał swoje obowiązki.", "answer": false }
        ],
        "explanation": "…",
        "difficulty": 2,
        "tags": ["informacje-wprost"],
        "lektury": ["latarnik"]
      }
    },
    {
      "number": "11",
      "passageId": "egzamin-probny-1-tekst-2",
      "points": 2,
      "scoring": "proportional",
      "exercise": {
        "id": "egzamin-probny-1-z11",
        "type": "matching",
        "subtopic": "czytanie-tekst-nieliteracki",
        "prompt": "Z podanych pytań wybierz te, na które odpowiedzi zawarto we wskazanych akapitach tekstu. Każdemu akapitowi przyporządkuj jedno pytanie.",
        "leftTitle": "Akapit",
        "rightTitle": "Pytanie",
        "left": [ { "id": "1", "text": "Akapit 2." }, { "id": "2", "text": "Akapit 4." }, { "id": "3", "text": "Akapit 5." } ],
        "right": [
          { "id": "A", "text": "…" }, { "id": "B", "text": "…" }, { "id": "C", "text": "…" }, { "id": "D", "text": "…" }, { "id": "E", "text": "…" }
        ],
        "answer": { "1": "C", "2": "A", "3": "E" },
        "explanation": "…",
        "difficulty": 2,
        "tags": ["pytania-do-akapitow"]
      }
    }
  ],
  "essayTopics": [
    { "id": "egzamin-probny-1-temat-1", "form": "rozprawka", "prompt": "…", "requirements": ["…", "…"], "lekturaRule": "wybrana-obowiazkowa", "needsSecondWork": true, "motifs": ["tesknota-za-ojczyzna"], "suggestedLektury": [ { "lektura": "latarnik", "why": "…" }, { "lektura": "pan-tadeusz", "why": "…" }, { "lektura": "kamienie-na-szaniec", "why": "…" } ], "planHints": ["…", "…", "…"], "difficulty": 2 },
    { "id": "egzamin-probny-1-temat-2", "form": "opowiadanie", "prompt": "…", "requirements": ["…", "…"], "lekturaRule": "wybrana-obowiazkowa", "needsSecondWork": false, "motifs": ["podroz"], "suggestedLektury": [ { "lektura": "hobbit", "why": "…" }, { "lektura": "maly-ksiaze", "why": "…" }, { "lektura": "opowiesci-z-narnii", "why": "…" } ], "planHints": ["…", "…", "…"], "difficulty": 2 }
  ]
}
```

(`"…"` is used above only to shorten the example; real files contain complete text everywhere.)

## 8. Validation rules (implemented in `tests/content.test.ts`; the build fails on any violation)

### 8.1 Structure
1. Every file parses as JSON and satisfies exactly the types above — **no unknown properties** at any level, no missing required ones, no `null` except `segments[].label`.
2. `id` = file name stem; `kind` matches the directory; `schemaVersion` = 1.
3. All ids match the formats of §2.3 and are unique across the **whole** content set.
4. Every `subtopic` of a theory card / exercise in a module exists in that module's `subtopics`; every subtopic has ≥ 1 theory card and ≥ 3 exercises.
5. Every `LekturaId` / `MotifId` / `ParagraphRole` value is from the fixed lists; `topicId` and `passageId` resolve.

### 8.2 Per type
- `single_choice`: option ids are `A…` in order; `answer` ∈ ids; option texts distinct.
- `multiple_choice`: 2 ≤ |answer| < |options|; answers ∈ ids, sorted, distinct.
- `true_false`: 2–4 statements.
- `matching`: answer keys = left ids; values ∈ right ids, distinct; not the identity order.
- `fill_blank` / `inline_choice`: markers `{{n}}` in the text ⇔ entries in `blanks` / `gaps` (same set, numbered 1…n in reading order); `accepted` non-empty with no duplicates after normalisation; `answer` ∈ `options`; options distinct.
- `ordering`: `answer` is a permutation of item ids and differs from the listed order.
- `find_error`: 1–5 well-formed markers; wrong ≠ right.
- `insert_punctuation`: 1–5 markers `{,}`, each after a word character and before a space; no markup; slots ≥ 3 × markers.
- `sentence_analysis`: every non-null label ∈ `labels`; ≥ 2 labelled segments; labels distinct.
- `reading`: 3–7 questions; question ids `<parentId>-qN`; ≥ 1 `open_answer`; passage length limits.
- `open_answer`: rubric sum 1–4; no `points`.
- `flashcard`: no `explanation`, no `points`.
- Every non-flashcard exercise: `explanation` ≥ 60 characters; `prompt` non-empty; `tags` 1–5 kebab-case.

### 8.3 Text
- No reserved sequence used outside its syntax (§2.1); markup pairs balanced; no HTML (`<` followed by a letter), no `http`, no ASCII `"` and no ` - ` (space-hyphen-space) in learner-facing strings.

### 8.4 Counting words (one rule for the whole app)
`text.trim().split(/\s+/)` and count the tokens that contain at least one letter or digit (`/[\p{L}\p{N}]/u`). Markup characters are stripped first. A hyphenated word counts as one.

### 8.5 Module quotas
Checked per module against the targets in `PLAN.md` §5 (number of theory cards, exercises, type mix, difficulty mix), plus:
- `single_choice` with 4 options: no option letter is the correct answer in more than 40% of the module's items (≥ 10 items).
- flashcards ≤ 15% of exercises; difficulty 1 ≤ 25% of exercises; difficulty 3 ≥ 20%.

## 9. Content rules for writers (not machine-checkable — the reviewer checks them)

1. **Correctness first.** Every linguistic claim must agree with standard school grammar (as in WSJP / *Wielki słownik poprawnej polszczyzny PWN* / *Zasady pisowni i interpunkcji* RJP). Every claim about a set book must be verifiable in the text of the book. If unsure — leave the item out.
2. **One defensible answer.** No item where a well-prepared pupil could argue for another option. For grammar items avoid borderline analyses (e.g. okolicznik vs dopełnienie in disputed cases, orzeczenie imienne with *to*), unless the explanation addresses them and the labels make the intended answer unique.
3. **Exam realism.** Use CKE wording for instructions (see examples). Difficulty is created by reasoning, not by trivia: no questions about page numbers, dates of publication, minor characters' details irrelevant to the plot.
4. **Explanations teach.** Say why the right answer is right, name the rule, and address the most tempting wrong answer. Never just "Poprawna odpowiedź to B".
5. **Distractors are plausible** and reflect real pupil errors (those listed in `RESEARCH.md` §6 are ideal material).
6. **Address the learner** in second person singular or neutrally; self-check rubric lines in first person feminine (*zrobiłam*, *podałam*). No jokes at the learner's expense, no childish tone — she is 14 and a good student.
7. **Copyright.**
   - Never copy tasks, passages or answer keys from CKE sheets or commercial books. "Na podstawie arkusza CKE" means *same task format and skill*, new text and new content.
   - Passages: write your own (mark `source` as "Tekst autorski przygotowany na potrzeby aplikacji") or use public-domain texts (author died before 1956, and for translations the translator too). Public domain among set books: Kochanowski, Krasicki, Mickiewicz, Słowacki, Fredro, Sienkiewicz, Prus, Żeromski, Konopnicka; poets: Leśmian, Staff (d. 1957 — **not** yet), Baczyński (d. 1944 — yes).
   - Still protected (quote at most 1–3 sentences, ≤ 40 words per exercise, with author and title, only as material for analysis): Kamiński, Mrożek, Brzechwa, Christa, Tolkien, Lewis and all modern Polish translations of Dickens, Saint-Exupéry, Molnár; poems of Szymborska, Herbert, Miłosz, Różewicz, Twardowski, Tuwim (d. 1953 — public domain), Gałczyński (d. 1953 — public domain).
   - When in doubt, paraphrase instead of quoting.
8. **No real private persons, brands, politics, religion-as-controversy, violence beyond what the set books contain.**
9. **Self-check before delivery:** run `npm run validate:content` (same checks as the test) and read every item once as the learner.
