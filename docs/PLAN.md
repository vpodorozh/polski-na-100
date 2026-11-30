# PLAN — „Polski na 100%" (aplikacja do egzaminu ósmoklasisty z języka polskiego)

Companion documents: `RESEARCH.md` (what the exam is — read first), `CONTENT_SCHEMA.md` (the content contract — binding for implementer and writers).

## 1. Goal and principles

Prepare one learner — a native-level Polish speaker, good 8th-grade student — for the exam on **Monday, 10 May 2027, 9:00** (150 min, 45 points). Today is 2026-11-29, so about 23 weeks.

Design principles (each one is traceable to `RESEARCH.md` §6–7):

1. **Spend effort where points are lost.** National success rates: language 48%, essay language/spelling/punctuation 29–36%, set-book reasoning tasks 44%. Language modules and "apply it" task types (insert commas, transform sentences, find errors) get the most exercises.
2. **Exam-realistic, never trivial.** CKE wording, CKE task formats, difficulty mostly 2–3 (see quotas in §5). Recall-only items are capped.
3. **Retrieval practice with immediate explanatory feedback** — every item explains *why*. Wrong items come back through spaced repetition; sessions interleave subtopics and formats.
4. **Set books are used, not memorised:** character + situation + conclusion for a thesis.
5. **Writing is trained in steps:** plan → draft with word counter → self-assessment against the 8 CKE criteria → comparison with annotated model essays.
6. No backend, no accounts, no AI grading. Everything self-contained and offline-capable after load.

UI language: **Polish only**. Feminine forms where the app addresses her past actions (*Rozwiązałaś*, *Zaznaczyłaś*).

## 2. Constraints and stack

- Static SPA. `npm install && npm run dev` runs it; `npm run build` emits static files in `dist/` deployable to GitHub Pages / Netlify (Vite `base: "./"`, hash-based routing, no server rewrites needed).
- **Vite + React + TypeScript (strict)**. Tests: **Vitest** (+ `@testing-library/react`, `jsdom`) and **Playwright** (e2e, Chromium only).
- Runtime dependencies kept to: `react`, `react-dom`, `react-router-dom` (HashRouter), `@dnd-kit/core` + `@dnd-kit/sortable` (touch- and keyboard-accessible drag-to-order). Nothing else without a written reason — no UI kit, no state library, no markdown library (the markup subset of `CONTENT_SCHEMA.md` §2 is rendered by a small in-house renderer, ~150 lines, unit-tested), no date library.
- Styling: plain CSS (CSS modules + custom properties), responsive from 360 px (she will also use a phone/tablet), light and dark theme, visible focus, full keyboard operation.
- Content: JSON under `src/content/` exactly as in `CONTENT_SCHEMA.md`, loaded eagerly with `import.meta.glob`; typed by `src/content/schema.ts`; validated by `src/content/validate.ts`, exposed as `npm run validate:content` and run inside `npm test`.
- Persistence: `localStorage` only, one versioned key, with export/import to a JSON file (backup, moving between devices).
- npm scripts: `dev`, `build`, `preview`, `test` (vitest run), `test:e2e` (playwright), `validate:content`, `lint` (tsc --noEmit).

## 3. Features

### 3.1 Pulpit (dashboard) — `#/`
- Countdown: „Do egzaminu zostało N dni" (exam date constant `2027-05-10`).
- Today's tasks from the study plan: due reviews count, suggested module, essay of the week.
- Progress per module: bar *przerobione* (share of exercises answered at least once) and *opanowane* (share in Leitner box ≥ 3); per-area summary (lektury / literackie / językowe / tworzenie).
- Estimated exam readiness: last mock exam score and trend; weakest 3 subtopics with a "Ćwicz" button.
- Streak of study days (gentle, no punishing messages).
- Button „Trening mieszany" — 12 interleaved items from all started modules, weighted towards weak subtopics.

### 3.2 Moduł — `#/modul/:id`
- Tabs: **Ściąga** (theory cards grouped by subtopic, "przeczytane" tick, pitfalls highlighted) and **Ćwiczenia**.
- Subtopic list with per-subtopic progress; start a session for the whole module or one subtopic.
- Session = 10 items (reading set counts as its number of questions; a set is never split). Composition: unseen first, then weakest; subtopics interleaved; difficulty ramps 1 → 3; no two consecutive items of the same type when avoidable.
- After each item: verdict, correct answer, **explanation**, optional link to the related theory card (same subtopic). At session end: score, list of mistakes, "Powtórz błędy teraz".
- In lektury modules a third tab **Lektury**: profile of each book (bohaterowie, plan wydarzeń, problematyka, motywy z argumentami, pułapki).

### 3.3 Powtórki (spaced repetition) — `#/powtorki`
- Leitner system, 5 boxes, intervals **1 / 3 / 7 / 14 / 30 days**.
  - First attempt correct → box 3 (due in 7 days). Later: correct → box + 1; wrong → box 1 (due tomorrow) and the item is re-queued at the end of the current session.
  - In the last 14 days before the exam intervals are capped at 7 days.
  - `open_answer`: correct iff self-grade ≥ 75% of points; `flashcard`: "Umiem" = correct.
- Review session: all due items, max 20, wrong-last-time first, interleaved across modules. Reading questions are shown with their passage.
- Separate list „Moje błędy" (items currently in box 1–2) with filters by module/type.

### 3.4 Egzamin próbny — `#/egzamin/:id`
- Start screen mirrors the CKE instruction page; list of set books available via a button (as on pages 3–4 of the real sheet).
- **150-minute countdown** (pausable only via an explicit "Przerwij" that marks the attempt as untimed), task navigation grid, passages pinned beside/above their tasks, no feedback until submission, autosave of answers every change (resume after reload).
- Part II: choose one of two topics, write in a textarea with live word count (app rule, schema §8.4), markers at 180 and 200 words.
- After submission: auto-graded tasks scored per schema §7; open tasks self-graded with rubric + model answer; essay self-graded with the criteria form of §3.5. Result page: points /45, %, part I vs II, per-area breakdown (by `subtopic` prefix), time used, comparison with the national mean (65% in 2026), all wrong items offered to "Powtórki".
- History of attempts with dates and scores.

### 3.5 Trener wypracowań — `#/wypracowanie`
- **Poradnik:** guide cards per form (rozprawka, przemówienie, opowiadanie) + criteria explained + phrase bank.
- **Tematy:** list filterable by form/motif/difficulty; real CKE topics are labelled.
- **Plan builder** for a chosen topic:
  - argumentative: stanowisko/teza → 2–3 × (argument → lektura + przykład → wniosek cząstkowy) → zakończenie (+ apel in a speech). The lektura picker suggests entries from all `LekturaProfile.motifs` matching the topic's `motifs`, plus the topic's `suggestedLektury`. Warning if fewer than the required works are used or if both examples come from the same book when a second work is required.
  - story: bohater z lektury (traits pulled from the profile), miejsce i czas, plan zdarzeń, and a checklist of the **10 creative elements** with the "≥ 6" target.
- **Pisanie:** editor with word counter (red < 181, amber 181–199, green ≥ 200), paragraph counter, timer (suggested 60 min), plan visible beside it, autosave, drafts list.
- **Samoocena:** form with the 8 CKE criteria (texts from `RESEARCH.md` §3 stored in `src/content/criteria.ts`): per criterion a few yes/no questions that map to points; language table (zakres × number of errors); automatic rules (≤ 180 words; criterion 1 = 0; no reference to the required set book = 0); total /20. Topic `requirements` are the checklist for criterion 1.
- **Wzory:** model essays with paragraph roles colour-coded and margin notes; mode „Oceń tę pracę" for `przecietne` essays — she scores first, then compares with `scores` and `commentary`.

### 3.6 Lektury — `#/lektury`
- Grid of all set books with status badge (obowiązkowa – całość / fragmenty / kontekst), per-book progress (exercises with that `LekturaId` in `lektury`), link to the profile and "Quiz z tej lektury" (session filtered by `lektury`).
- **Motywy:** pick a motif → all books' arguments and examples for it (from profiles) → quiz from `lektury-motywy`.

### 3.7 Plan nauki — `#/plan`
- Weekly calendar from the start date (first launch, default 2026-11-30) to 2027-05-10, generated by `src/plan/generatePlan.ts` from the template in §7; each week lists modules, the essay task and mock exams; items are ticked automatically from progress (manual tick also possible). If she falls behind, "Przelicz plan" redistributes the remaining work.
- Daily goal setting (default: due reviews + 15 new items ≈ 25 min).

### 3.8 Ustawienia — `#/ustawienia`
Theme, daily goal, start date, export / import progress (JSON file), reset with confirmation, short "O egzaminie" page (structure, criteria, dates — from `RESEARCH.md`).

### 3.9 Exercise components (one React component per `type`)

| type | Interaction | Notes |
|---|---|---|
| `single_choice` | radio cards A–D | |
| `multiple_choice` | checkboxes | |
| `true_false` | table with P / F buttons per row (CKE look) | |
| `matching` | select per left item (dropdown on mobile, click-pair on desktop) | used right options greyed |
| `fill_blank` | text inputs inline in the sentence | normalisation per schema §5.6; „Prawie – sprawdź polskie znaki" |
| `inline_choice` | `<select>` inline | |
| `ordering` | drag (dnd-kit) + up/down buttons | |
| `find_error` | clickable tokens | shows corrections after checking |
| `insert_punctuation` | clickable slots between words toggle a comma | |
| `sentence_analysis` | per segment a label picker (chips) | |
| `reading` | passage (sticky/collapsible) + questions one by one | paragraph numbers when requested |
| `open_answer` | textarea (+ word counter if `minWords`) → reveal model answer → rubric checkboxes | |
| `flashcard` | flip → Umiem / Jeszcze nie | |

All share: prompt, optional stimulus box (special styling for `opis_obrazu` and `haslo_slownikowe`), optional hint, "Sprawdź" → feedback panel with explanation → "Dalej".

## 4. Architecture

```
src/
  main.tsx, App.tsx, routes.tsx
  content/
    schema.ts            types copied from CONTENT_SCHEMA.md
    validate.ts          pure function validateAll(files) → Issue[]
    index.ts             import.meta.glob loader, lookups by id / subtopic / lektura
    labels.ts            Polish names for LekturaId, MotifId, ParagraphRole, Area
    criteria.ts          the 8 CKE essay criteria (static data)
    modules/*.json  exams/*.json  wypracowanie.json
  engine/
    grade.ts             grade(exercise, answer) → { correct, itemResults, points }   (pure, unit-tested per type)
    normalize.ts         fill_blank normalisation
    tokens.ts            parsers for {{n}}, [[a|b]], {,}
    srs.ts               Leitner scheduling
    session.ts           session composer (interleaving, priorities)
    words.ts             word counter
    examScore.ts         exam scoring incl. proportional + essay rules
  plan/generatePlan.ts
  store/                 progress store: load / migrate / save (debounced) / export / import; React context + reducer
  ui/                    RichText renderer, layout, shared controls
  features/              dashboard, module, review, exam, essay, lektury, plan, settings
  exercises/             one component per exercise type + ExerciseShell
  i18n/pl.ts             all UI strings
tests/                   content.test.ts + unit tests;  e2e/*.spec.ts
scripts/validate-content.ts
```

**Progress store** (localStorage key `polish-exam/v1`):

```ts
interface ProgressV1 {
  version: 1;
  startedOn: string;                       // YYYY-MM-DD
  settings: { sessionSize: number; /* 5–20 items per practice session, default 10 */ theme: "auto" | "light" | "dark" };
  items: Record<string, {                  // key = exercise id (reading: question id)
    box: 1 | 2 | 3 | 4 | 5; due: string;   // YYYY-MM-DD
    attempts: number; correct: number; lastAt: string; lastCorrect: boolean;
  }>;
  theoryRead: string[];                    // theory card ids
  studyDays: string[];                     // dates with ≥ 1 answered item
  exams: { examId: string; startedAt: string; finishedAt?: string; timed: boolean;
           answers: Record<string, unknown>; selfGrades: Record<string, number>;
           essay?: { topicId: string; text: string; scores?: Record<string, number> };
           pointsPart1?: number; pointsPart2?: number }[];
  essays: { id: string; topicId: string; plan: unknown; text: string; updatedAt: string;
            scores?: Record<string, number> }[];
  planTicks: string[];
}
```

Unknown item ids in storage are ignored (content may change); a `version` bump runs a migration. All date logic uses local dates; "today" is injectable for tests.

## 5. Content modules (one writer agent per file)

13 topic modules + essay file + 3 mock exams = **17 writer tasks**. (The brief suggested 8–12 modules; the split below keeps every file within one writer's capacity and gives the six most-tested set-book groups their own files.)

### 5.0 Rules common to all topic modules

- Counts per module are given below. **Difficulty mix:** level 1 ≤ 25%, level 2 ≈ 45–55%, level 3 ≥ 20–30%.
- **Type mix (minimum):** at least 6 different exercise types per module; `open_answer` ≥ 10%; flashcards ≤ 15%; no single type > 35% (exception: `reading` in `czytanie-ze-zrozumieniem`).
- Subtopic ids listed below are **mandatory and exhaustive** (writers copy them verbatim into `subtopics`; titles are the Polish names given). Each subtopic: ≥ 1 theory card, ≥ 3 exercises (aim for an even spread unless a weight is given).
- Every exercise built on a real CKE task format carries `source`.
- Set-book facts must be checked against the text; language facts against RJP/PWN/WSJP.

### 5.1 Module table

| order | File (`src/content/modules/`) | Title | area | Theory | Exercises |
|---|---|---|---|---|---|
| 1 | `ortografia-interpunkcja.json` | Ortografia i interpunkcja | jezykowe | 12–15 | 70–80 |
| 2 | `czesci-mowy-fleksja.json` | Części mowy i odmiana wyrazów | jezykowe | 10–14 | 55–70 |
| 3 | `skladnia.json` | Składnia | jezykowe | 12–15 | 65–80 |
| 4 | `slowotworstwo-slownictwo.json` | Słowotwórstwo, słownictwo i style | jezykowe | 12–15 | 60–75 |
| 5 | `teoria-literatury.json` | Teoria literatury i analiza wiersza | literackie | 12–15 | 60–75 |
| 6 | `czytanie-ze-zrozumieniem.json` | Czytanie ze zrozumieniem i teksty kultury | literackie | 8–10 | 14–16 reading sets + 15–20 single items |
| 7 | `tworzenie-wypowiedzi.json` | Argumentacja i formy wypowiedzi | tworzenie | 10–12 | 50–60 |
| 8 | `lektury-dramat.json` | Lektury: *Zemsta*, *Balladyna*, *Dziady cz. II* | lektury | 8–10 | 60–70 |
| 9 | `lektury-mickiewicz-kochanowski.json` | Lektury: *Pan Tadeusz*, ballady i Kochanowski | lektury | 10–12 | 65–75 |
| 10 | `lektury-proza-xix.json` | Lektury: *Opowieść wigilijna*, *Latarnik*, *Quo vadis*, *Syzyfowe prace* | lektury | 8–10 | 60–70 |
| 11 | `lektury-xx-wiek.json` | Lektury: *Kamienie na szaniec*, *Mały Książę*, *Artysta* | lektury | 8–10 | 55–65 |
| 12 | `lektury-klasy-4-6.json` | Lektury z klas IV–VI i konteksty | lektury | 11–13 | 60–70 |
| 13 | `lektury-motywy.json` | Motywy i argumenty — lektury przekrojowo | lektury | 9–11 | 60–70 |
| — | `src/content/wypracowanie.json` | Wypracowanie | (essay file) | see 5.15 | — |
| — | `src/content/exams/egzamin-probny-1.json` … `-3.json` | Egzaminy próbne | (exam files) | see §6 | — |

### 5.2 `ortografia-interpunkcja` — required: `inline_choice` ≥ 15, `insert_punctuation` ≥ 15, `find_error` ≥ 10, `fill_blank` ≥ 6
Material: the real pupil errors quoted in `RESEARCH.md` §6. Avoid every case affected by the 2026 spelling reform, or accept both variants.

| Subtopic id | Title | Must cover |
|---|---|---|
| `u-o-rz-z-h-ch` | Pisownia ó/u, rz/ż, h/ch | wymiany, zakończenia (-ów, -ówka, -uje), wyjątki, wyrazy „do zapamiętania"; trudne: *bohater, wahać się, hojny, spojrzeć, żuraw/rzeka* |
| `nie-z-czesciami-mowy` | „Nie" z różnymi częściami mowy | rzeczowniki, przymiotniki, przysłówki, czasowniki, imiesłowy przysłówkowe, zaimki, liczebniki; przeciwstawienia (*nie mądry, lecz…*); bez przypadków spornych po reformie |
| `pisownia-laczna-i-rozdzielna` | Pisownia łączna i rozdzielna | wyrażenia przyimkowe (*na pewno, w ogóle, od razu, po prostu, na razie, naprawdę, wkrótce, zza, spod*), „by" z czasownikami i innymi wyrazami, *-że, -li*, przedrostki, *eks-, super-, mini-* |
| `wielka-i-mala-litera` | Wielka i mała litera | tytuły utworów (**tylko pierwszy wyraz**), nazwy własne, narodowości vs przymiotniki, nazwy świąt i wydarzeń (*powstanie warszawskie*, *Szare Szeregi*, *akcja pod Arsenałem*), zwroty grzecznościowe w przemówieniu |
| `nosowki-i-koncowki` | Samogłoski nosowe i końcówki | ą/ę vs om/em/on/en, **-ę w 1. os.** (*dziękuję, proponuję*) i w bierniku (*tę książkę, ojczyznę*), *wziąłem/wzięłam/wzięli*, *-ii/-i/-ji*, *-ą/-om* (C. l.mn.) |
| `zmiekczenia-i-dzwiecznosc` | Spółgłoski miękkie, dźwięczne i bezdźwięczne | *ś/si, ć/ci*, utrata dźwięczności (*wstążka, prośba, ławka*), grupy spółgłoskowe, wymiana głosek w wyrazach pokrewnych jako narzędzie sprawdzania |
| `przecinek-w-zdaniu-pojedynczym` | Przecinek w zdaniu pojedynczym | wyliczenia, powtórzone spójniki, wołacz, wtrącenia (dwa przecinki), dopowiedzenia; **gdzie przecinka NIE stawiamy** (po okoliczniku na początku zdania, przed *jak* w porównaniu) |
| `przecinek-w-zdaniu-zlozonym` | Przecinek w zdaniu złożonym | przed *że, który, ponieważ, aby, gdy, czy*; zdania współrzędne (przed *ale, lecz, więc, zatem* — tak; przed *i, oraz, lub, albo* — nie); zdanie wtrącone w środek; *mimo że, dlatego że, chyba że, tylko że* |
| `przecinek-a-imieslowy` | Przecinek a imiesłowowy równoważnik zdania | na początku, w środku, na końcu zdania; imiesłów przymiotnikowy (bez obowiązkowego przecinka w typowych użyciach — tylko przykłady bezsporne) |
| `inne-znaki` | Dwukropek, średnik, nawias, cudzysłów, myślnik | funkcje; cudzysłów a tytuły; myślnik w miejscu domyślnego członu |
| `zapis-dialogu-i-cytatu` | Zapis dialogu i cytowanie | myślniki w dialogu, wielka/mała litera po wypowiedzi, kropka; cytat z dwukropkiem i cudzysłowem; mowa niezależna |
| `bledy-w-wypracowaniu` | Korekta tekstu — błędy mieszane | krótkie „uczniowskie" akapity z 3–5 błędami różnego typu (`find_error`, `insert_punctuation`); najtrudniejsze zadania modułu |

### 5.3 `czesci-mowy-fleksja` — required: `sentence_analysis` ≥ 8 (labels = części mowy), `fill_blank` ≥ 10, `inline_choice` ≥ 8

| Subtopic id | Title | Must cover |
|---|---|---|
| `rozpoznawanie-czesci-mowy` | Części mowy w tekście | wszystkie 10; odmienne/nieodmienne; pułapki: przyimek vs przysłówek (*dookoła, blisko*), partykuła vs spójnik, zaimki różnych typów, ten sam wyraz w dwóch funkcjach |
| `czasownik-formy` | Formy czasownika | osoba, liczba, czas, tryb, rodzaj, aspekt; tryb przypuszczający i rozkazujący; czasowniki nieregularne w czasie przeszłym (*przystał/przystanął, szedł/szła, wziął/wzięła*) |
| `formy-nieosobowe` | Nieosobowe formy czasownika | bezokolicznik, *-no/-to*, konstrukcje z *się*, *trzeba, można, warto*; funkcja w tekście (2025: 39%) |
| `strona-czynna-i-bierna` | Strona czynna i bierna | przekształcanie w obie strony, czasowniki nieprzechodnie, cel użycia strony biernej |
| `imieslowy` | Imiesłowy | cztery typy, tworzenie od podanego czasownika, odmiana przymiotnikowych, odróżnianie od przymiotnika i od form *-no/-to* |
| `rzeczownik-i-przypadki` | Rzeczownik i przypadki | pytania przypadków, funkcje; trudne formy: *przyjaciół/przyjaciołom/przyjaciółmi, oczu/oczami, rąk/rękami, księcia/książę, ludzi, roku/lat, tygodnia, pieniędzy, dzieci/dziećmi*; rzeczowniki nieodmienne |
| `przymiotnik-przyslowek-stopniowanie` | Przymiotnik, przysłówek, stopniowanie | regularne, nieregularne, opisowe; błędy (*bardziej lepszy*); przymiotniki niestopniowalne |
| `liczebnik` | Liczebnik | rodzaje (główne, porządkowe, zbiorowe, ułamkowe, nieokreślone); *dwoje dzieci, pięciorga, półtora/półtorej*; daty (*w dwa tysiące dwudziestym siódmym roku, dziesiątego maja*); składnia liczebnika z rzeczownikiem |
| `zaimek` | Zaimek | rodzaje; formy długie i krótkie (*mnie/mi, ciebie/cię, jego/go/niego*), *tę/tą*, *swój* vs *mój*, zaimki w spójności tekstu |
| `nazwy-wlasne-odmiana` | Odmiana imion, nazwisk i nazw miejscowych | nazwiska męskie i żeńskie, pary małżeńskie (*państwo Nowakowie*), nazwiska obce z lektur (*Scrooge’a, Saint-Exupéry’ego, Dickensa, Molnára*), miejscowości (*w Zakopanem, do Kielc*), nazwy mieszkańców |

### 5.4 `skladnia` — required: `sentence_analysis` ≥ 14, `fill_blank` ≥ 10 (przekształcenia), `open_answer` ≥ 8 (przekształcenia z interpunkcją, wzorem zad. 8.2 z 2026 r.)

| Subtopic id | Title | Must cover |
|---|---|---|
| `czesci-zdania` | Części zdania | podmiot, orzeczenie, przydawka, dopełnienie, okolicznik — pytania i sposoby wyrażania; **przydawka rzeczowna w dopełniaczu vs dopełnienie** (2026: 33%); okoliczniki: czasu, miejsca, sposobu, celu, przyczyny |
| `rodzaje-podmiotu-i-orzeczenia` | Podmiot i orzeczenie — rodzaje | podmiot gramatyczny, logiczny, domyślny, szeregowy; zdanie bezpodmiotowe; orzeczenie czasownikowe i imienne (łącznik + orzecznik) |
| `zwiazki-wyrazow` | Związki wyrazów w zdaniu | związek główny i poboczne; zgody, rządu, przynależności; wyraz określany i określający; błędy w związkach (z przykładów CKE) |
| `wypowiedzenie-zdanie-rownowaznik` | Zdanie i równoważnik zdania | wypowiedzenie, zdanie, równoważnik; oznajmujące/pytające/rozkazujące/wykrzyknikowe; zdanie pojedyncze nierozwinięte i rozwinięte; liczenie orzeczeń |
| `zdania-zlozone-wspolrzednie` | Zdania złożone współrzędnie | łączne, rozłączne, przeciwstawne, wynikowe; spójniki; bezspójnikowe |
| `zdania-zlozone-podrzednie` | Zdania złożone podrzędnie | podmiotowe, orzecznikowe, przydawkowe, dopełnieniowe, okolicznikowe (czasu, miejsca, sposobu, celu, przyczyny, warunku, przyzwolenia); pytanie od zdania nadrzędnego |
| `zdania-wielokrotnie-zlozone` | Zdania wielokrotnie złożone | liczba zdań składowych, relacje między nimi (segmenty = zdania składowe), budowanie z podanych zdań pojedynczych i spójników (2025: 45%, 2026: 42%) |
| `imieslowowy-rownowaznik` | Imiesłowowy równoważnik zdania | budowa; **warunek tożsamości wykonawcy** i relacji czasowej; rozpoznawanie i poprawianie błędów (*Idąc do szkoły, padał deszcz*); przekształcenia w obie strony |
| `przeksztalcenia` | Przekształcanie wypowiedzeń | złożone ↔ pojedyncze, zdanie ↔ równoważnik, czynna ↔ bierna w zdaniu, łączenie zdań bez powtórzeń |
| `mowa-zalezna-i-niezalezna` | Mowa zależna i niezależna | rozpoznawanie, przekształcanie w obie strony (zmiana osoby, czasu, zaimków, okoliczników), interpunkcja |
| `wyrazy-poza-zdaniem-i-szyk` | Wyrazy poza zdaniem, szyk | wołacz, wykrzyknik, wtrącenie; szyk a sens i poprawność (błędy szyku z wypracowań) |

### 5.5 `slowotworstwo-slownictwo`

| Subtopic id | Title | Must cover |
|---|---|---|
| `wyraz-podstawowy-i-pochodny` | Wyraz podstawowy i pochodny | definicja słowotwórcza, temat słowotwórczy, formant, oboczności w temacie; łańcuch słowotwórczy |
| `rodzaje-i-funkcje-formantow` | Formanty i ich funkcje | przedrostek, przyrostek, wrostek, formant zerowy; kategorie: wykonawca czynności, narzędzie, miejsce, cecha, czynność, zdrobnienie, zgrubienie, nazwa żeńska, nazwa mieszkańca; **ta sama / inna funkcja formantu** (CKE 2026) |
| `rodzina-wyrazow` | Rodzina wyrazów | rdzeń, wyrazy pokrewne, oboczności rdzenia; pozorne pokrewieństwo (*woda – wódz*, *góra – górnik – ogórek*) |
| `wyrazy-zlozone` | Wyrazy złożone | złożenia, zrosty, zestawienia; pisownia z łącznikiem przymiotników złożonych (*biało-czerwony* vs *jasnoniebieski*) |
| `frazeologizmy` | Związki frazeologiczne i przysłowia | znaczenie, użycie w kontekście, frazeologizmy mitologiczne i biblijne, **błędy frazeologiczne** (*odnieść porażkę*, nie: *sukces* itd.), dobór powiedzenia do myśli tekstu (CKE 2025) |
| `znaczenie-wyrazow` | Znaczenie wyrazów | synonimy (różnice odcieni), antonimy, homonimy, wyrazy wieloznaczne, znaczenie dosłowne i przenośne, **treść i zakres znaczeniowy** |
| `zroznicowanie-slownictwa` | Zróżnicowanie słownictwa | archaizmy (z *Zemsty*, *Pana Tadeusza*), neologizmy, kolokwializmy, terminy naukowe, wyrazy rodzime i zapożyczone, słownictwo neutralne i wartościujące; funkcje w tekście |
| `style-jezykowe` | Style i odmiany języka | potoczny, urzędowy, artystyczny, naukowy, publicystyczny; mówiony/pisany; oficjalny/nieoficjalny; rozpoznawanie stylu fragmentu i przeredagowanie |
| `kultura-jezyka` | Norma, błąd, grzeczność językowa | norma wzorcowa i użytkowa; typy błędów (fleksyjny, składniowy, leksykalny, frazeologiczny, stylistyczny); pleonazmy (*cofnąć się do tyłu*); etykieta, formy adresatywne; komunikacja niewerbalna |
| `fonetyka-i-akcent` | Głoska, sylaba, akcent | głoska vs litera (liczenie), podział na sylaby, upodobnienia (ubezdźwięcznienie, udźwięcznienie), akcent: reguła i wyjątki (*matematyka, zrobiliśmy, osiemset, w ogóle*) — tylko 10–12% ćwiczeń |
| `slowniki` | Słowniki | który słownik do czego; czytanie hasła słownikowego (`stimulus` kind `haslo_slownikowe`); definicja → argument (CKE 2026 zad. 4) |

### 5.6 `teoria-literatury` — required: ≥ 6 `reading` sets on public-domain poems (kind `poezja`), `matching` ≥ 8

| Subtopic id | Title | Must cover |
|---|---|---|
| `rodzaje-literackie` | Epika, liryka, dramat | cechy, przypisywanie utworów (z listy lektur) do rodzaju |
| `gatunki-epickie` | Gatunki epickie | baśń, legenda, mit, przypowieść, bajka, opowiadanie, nowela, powieść i jej odmiany, **epopeja**; cechy gatunkowe na przykładach lektur |
| `gatunki-liryczne` | Gatunki liryczne i ballada | **fraszka, pieśń, tren**, hymn; **ballada** jako gatunek łączący cechy trzech rodzajów |
| `gatunki-dramatyczne-i-budowa-dramatu` | Dramat: komedia, tragedia, budowa | komedia, tragedia; akt, scena, tekst główny, **didaskalia**, monolog, dialog |
| `srodki-stylistyczne` | Środki stylistyczne i ich funkcje | wszystkie z PP (lista w `RESEARCH.md` §5) — zawsze: rozpoznaj **i** określ funkcję; odróżnianie par mylonych (uosobienie/ożywienie, porównanie/przenośnia, epitet/przydawka) |
| `budowa-wiersza` | Budowa wiersza | wers, strofa, rym (rodzaje, układy), refren, rytm, liczba sylab |
| `narracja-i-swiat-przedstawiony` | Narrator i świat przedstawiony | narracja 1- i 3-osobowa, wiedza narratora, fabuła, akcja, wątek główny i poboczne, punkt kulminacyjny, puenta, tytuł i motto, retrospekcja, realizm/fantastyka |
| `podmiot-liryczny-i-sytuacja-liryczna` | Podmiot liryczny, adresat, sytuacja liryczna | „ja" liryczne vs autor, liryka bezpośrednia/zwrot do adresata, nastrój, obrazy poetyckie |
| `komizm-ironia-symbol-alegoria` | Komizm, ironia, symbol, alegoria | komizm postaci, sytuacji, słowny (*Zemsta*); ironia; symbol vs alegoria (bajki, *Mały Książę*) |
| `analiza-wiersza` | Analiza i interpretacja wiersza | zestawy `reading`: sens dosłowny i przenośny, postawa podmiotu, funkcja środków, własne rozumienie z uzasadnieniem (`open_answer`) |
| `konteksty` | Konteksty i nawiązania | biograficzny, historyczny, kulturowy; motywy mitologiczne i biblijne; wartości uniwersalne; nawiązania w kulturze popularnej |

### 5.7 `czytanie-ze-zrozumieniem`
14–16 `reading` sets (each 4–6 questions, passage 250–450 words, **author's own texts**: popularnonaukowe ≥ 7, publicystyczne ≥ 5, 1–2 naukowe; topics a 14-year-old finds worthwhile: science, psychology of learning, language, history, culture, technology, nature) + 15–20 standalone items on texts of culture.

| Subtopic id | Title | Must cover |
|---|---|---|
| `informacje-wprost-i-posrednio` | Informacje wprost i pośrednio | wyszukiwanie, wnioskowanie, „która informacja jest niezgodna z tekstem" |
| `temat-i-glowna-mysl` | Temat i główna myśl | tytuł a treść, zdanie najlepiej oddające myśl, intencja autora |
| `relacje-miedzy-akapitami` | Budowa tekstu i związki między akapitami | funkcja akapitu, relacje (rozwinięcie, przykład, kontrast, wniosek), dobieranie pytań do akapitów (`matching`) |
| `fakt-i-opinia` | Fakt i opinia | sygnały językowe opinii, informacje ważne i drugorzędne |
| `teza-argument-przyklad-w-tekscie` | Teza, argument i przykład w tekście | odtwarzanie toku rozumowania autora; argument vs przykład (słabość z raportów CKE) |
| `srodki-jezykowe-w-tekscie` | Język i styl tekstu | funkcja porównań, pytań, cudzysłowu, terminów; styl; słownictwo wartościujące; znaczenie wyrazu w kontekście |
| `streszczenie-i-parafraza` | Streszczenie i parafraza | streszczenie akapitu w jednym zdaniu (`open_answer`), wybór najlepszego streszczenia, parafraza zdania |
| `gatunki-dziennikarskie-i-rodzaje-tekstow` | Rodzaje tekstów | informacyjny/publicystyczny/reklamowy; artykuł, wywiad, reportaż; literatura piękna vs popularnonaukowa i naukowa |
| `plakat-obraz-fotografia` | Plakat, obraz, fotografia | `stimulus` kind `opis_obrazu`; elementy i symbolika; **związek z lekturą** (przekład intersemiotyczny, CKE 2025 zad. 11, 2026 zad. 9) — ≥ 10 items |
| `teatr-film-komiks` | Teatr, film, komiks | tworzywo teatru i filmu, adaptacja a pierwowzór, cechy komiksu (*Kajko i Kokosz*) |

### 5.8 `tworzenie-wypowiedzi` — required: `open_answer` ≥ 18, `ordering` ≥ 8

| Subtopic id | Title | Must cover |
|---|---|---|
| `teza-hipoteza-argument-przyklad` | Teza, hipoteza, argument, przykład | rozróżnianie; **argument ≠ przykład**; formułowanie argumentu do tezy (CKE 2026 zad. 4) |
| `rodzaje-argumentow-i-kontrargument` | Rodzaje argumentów, kontrargument | rzeczowe, logiczne, emocjonalne; hierarchia argumentów; odpieranie kontrargumentu |
| `wnioskowanie` | Wnioskowanie | wniosek cząstkowy i końcowy; czy wniosek wynika z przesłanek; dopisywanie wniosku do przykładu |
| `srodki-retoryczne-i-perswazja` | Środki retoryczne, perswazja, manipulacja | pytanie retoryczne, apostrofa, powtórzenie, wyliczenie, formy 1. i 2. os. l.mn.; perswazja a manipulacja; etyka wypowiedzi |
| `akapit-i-spojnosc` | Akapit i spójność tekstu | budowa akapitu, wskaźniki spójności, porządkowanie akapitów i zdań (`ordering`), usuwanie zdania nie na temat |
| `styl-i-stosownosc` | Styl i stosowność | kolokwializmy w rozprawce, powtórzenia, pustosłowie, mieszanie stylów; przeredagowanie zdań |
| `bledy-jezykowe-w-tekscie` | Błędy językowe w wypracowaniach | składniowe, fleksyjne, leksykalne, frazeologiczne — z materiału `RESEARCH.md` §6; poprawianie (`find_error`, `fill_blank`, `open_answer`) |
| `ogloszenie` | Ogłoszenie | 5 elementów + 2 argumenty + poprawność (rubric jak w schemacie); ≥ 6 pełnych zadań + zadania „co jest nie tak z tym ogłoszeniem" |
| `zaproszenie` | Zaproszenie | kto, kogo, na co, kiedy, gdzie + zwroty grzecznościowe + argumenty zachęcające; ≥ 5 pełnych zadań |
| `krotka-odpowiedz-z-uzasadnieniem` | Krótka odpowiedź z uzasadnieniem | stanowisko + uzasadnienie; „podaj lekturę, bohatera i sytuację" (CKE 2025 zad. 7, 2026 zad. 15); ocenianie przykładowych odpowiedzi uczniów (pełna / niepełna / zerowa) |
| `elementy-opowiadania` | Elementy opowiadania | 10 elementów twórczych — rozpoznawanie w tekście; narracja; dialog; puenta; twórcze vs odtwórcze użycie lektury |

### 5.9–5.13 Lektury modules — common structure

- `lektury`: one `LekturaProfile` per set book of the module (ids below), complete per schema.
- `subtopics`: **one per set book with `id` = its `LekturaId`** (title = title of the work), plus the three common ones:
  - `gatunki-i-konteksty` — rodzaj, gatunek, cechy gatunkowe w tym utworze, kontekst historyczny/biograficzny;
  - `rozpoznawanie-fragmentow` — rozpoznaj utwór/bohatera po krótkim fragmencie lub opisie sytuacji (for protected texts: paraphrase or ≤ 40-word quotation);
  - `argumentacja-z-lektury` — `open_answer` in CKE format (stanowisko + uzasadnienie ze znajomości całości; bohater + sytuacja do podanej zasady; argument do tezy).
- Per set book read in full: ≥ 14 exercises; per short work/fragment: ≥ 7. In every module: `ordering` (plan wydarzeń) ≥ 3, `matching` (bohater ↔ cecha/czyn) ≥ 4, `true_false` ≥ 8, `open_answer` ≥ 10, at least 2 `reading` sets on a public-domain fragment where the book is in the public domain.
- Questions test understanding: motives of characters, cause and effect, meaning of key scenes, evaluation of attitudes, genre features, language of the fragment — not trivia.
- Theory cards: for each book one card "Najważniejsze o utworze" (geneza, gatunek, sens tytułu) and, for books read in full, one card "Problematyka i motywy".

| File | `lektury` profiles (LekturaId) | Special requirements |
|---|---|---|
| `lektury-dramat.json` | `zemsta`, `balladyna`, `dziady-cz-2` | komizm w *Zemście* (postaci, sytuacyjny, słowny), sens tytułu; *Balladyna*: wina i kara, władza, baśniowość i fantastyka, tragizm; *Dziady*: obrzęd, trzy rodzaje duchów i przestrogi (nauki moralne), ludowa sprawiedliwość; budowa dramatu, didaskalia |
| `lektury-mickiewicz-kochanowski.json` | `pan-tadeusz`, `switezianka`, `reduta-ordona`, `kochanowski-fraszki`, `kochanowski-piesni`, `kochanowski-treny` | *Pan Tadeusz*: tylko zdarzenia i postaci z ksiąg **I, II, IV, X, XI, XII** w zadaniach zamkniętych (oznaczyć księgę w `tags`, np. `ksiega-12`), ale profil obejmuje całość (Jacek Soplica — przemiana; spór o zamek; obyczaje szlacheckie; inwokacja; epopeja); ballada — cechy, wina i kara, natura; *Reduta Ordona* — patriotyzm, bohaterstwo, relacja adiutanta; fraszki i pieśń — zawsze z tekstem w zadaniu (wybór nauczyciela bywa różny); **treny VII i VIII** — sytuacja liryczna, obraz Urszulki, środki |
| `lektury-proza-xix.json` | `opowiesc-wigilijna`, `latarnik`, `quo-vadis`, `syzyfowe-prace` | Scrooge — etapy przemiany, trzy duchy; *Latarnik* — nowela, tułaczka, tęsknota, rola *Pana Tadeusza*; *Quo vadis* — Winicjusz i Ligia, Petroniusz, Neron, chrześcijanie, przemiana Winicjusza, sens tytułu; *Syzyfowe prace* — rusyfikacja, Marcin Borowicz, Zygier i lekcja polskiego, Andrzej Radek, sens tytułu |
| `lektury-xx-wiek.json` | `kamienie-na-szaniec`, `maly-ksiaze`, `artysta` | *Kamienie*: Alek, Rudy, Zośka — charakterystyki i różnice, mały sabotaż, akcja pod Arsenałem, braterstwo i służba, literatura faktu, sens tytułu (≥ 22 exercises); *Mały Książę*: planety i ich mieszkańcy jako alegorie, róża, lis („oswoić", odpowiedzialność), przypowieść; *Artysta*: Kogut, Lis, narrator — ironia, satyra na pychę i brak samokrytyki |
| `lektury-klasy-4-6.json` | `chlopcy-z-placu-broni`, `hobbit`, `opowiesci-z-narnii`, `akademia-pana-kleksa`, `kajko-i-kokosz`, `mity-greckie`, `biblia` | profiles with status `kontekst` for `mity-greckie` and `biblia` (in `bohaterowie`: postaci mitów/przypowieści; in `planWydarzen`: one sentence per myth/parable listed in `RESEARCH.md` §4.2); extra subtopic `bajki-i-inne-konteksty` (bajki Krasickiego, *Katarynka*, *W pustyni i w puszczy* — as essay material only). Full-knowledge questions for the five books **and** fragment-based ones (rule for 2027 uncertain — see `RESEARCH.md` §4.1). *Chłopcy*: Nemeczek, Boka, Gereb, honor, zdrada i przebaczenie, poświęcenie; *Hobbit*: przemiana Bilba, odwaga, chciwość (Thorin, Smaug); *Narnia*: Edmund — zdrada i odkupienie, Aslan — ofiara, dobro i zło |

### 5.14 `lektury-motywy` (no `lektury` profiles; covers **all** set books)

| Subtopic id | Title | Must cover |
|---|---|---|
| `przyjazn-milosc-rodzina` | Przyjaźń, miłość, rodzina | przykłady z ≥ 6 lektur; porównania par bohaterów |
| `odwaga-poswiecenie-patriotyzm` | Odwaga, poświęcenie, patriotyzm | *Kamienie*, *Reduta*, *Pan Tadeusz*, *Chłopcy*, *Latarnik*, *Syzyfowe prace*, *Hobbit* |
| `wina-kara-przemiana` | Wina, kara i przemiana bohatera | Balladyna, Scrooge, Jacek Soplica, Edmund, widma z *Dziadów*, Winicjusz, Bilbo |
| `dobro-zlo-wladza` | Dobro i zło, władza, chciwość | Balladyna, Neron, Biała Czarownica, Thorin, Cześnik i Rejent |
| `dojrzewanie-marzenia-wytrwalosc` | Dojrzewanie, marzenia, wytrwałość | Marcin Borowicz, Mały Książę, Nemeczek, Skawiński, Syzyf i Prometeusz jako konteksty |
| `dobor-lektury-do-tezy` | Dobór lektury i bohatera do tezy | dla podanej tezy/zasady wybierz najlepszy przykład i uzasadnij; odrzuć przykład pozorny (pasuje „po słowie-kluczu", ale nie dowodzi tezy) |
| `bohaterowie-porownania` | Bohaterowie — porównania i pułapki | kto jest kim, mylone postaci i tytuły, cechy ↔ czyny (`matching`), prawda/fałsz przekrojowo |
| `rozpoznawanie-fragmentow` | Rozpoznaj lekturę | po fragmencie, opisie sceny, cytacie, rekwizycie |
| `lektura-a-tekst-kultury` | Lektura a obraz, plakat, rekwizyt | `opis_obrazu` → która lektura i dlaczego (≥ 8 `open_answer` / `single_choice`) |

Required: `open_answer` ≥ 15, `matching` ≥ 10, `ordering` ≥ 4 (uporządkuj: teza → argument → przykład → wniosek), flashcards 6–9 (bohater → „do jakich tematów pasuje").

### 5.15 `wypracowanie.json` (essay file — schema §6)

- `guides` 10–14: jak czytać temat i wypisać elementy polecenia; rozprawka (budowa, teza/hipoteza); przemówienie (zwroty do adresatów, środki retoryczne, apel); opowiadanie twórcze (10 elementów, narracja, dialog, puenta, **twórcze** użycie lektury); argument – przykład – wniosek; jak funkcjonalnie użyć lektury; kompozycja i akapity; styl; kryteria CKE punkt po punkcie; „pułapki za 0 punktów" (≤ 180 wyrazów, brak lektury, zła forma); 15 minut na korektę (język, ortografia, interpunkcja); zarządzanie czasem (ok. 60–70 min na wypracowanie).
- `topics` 24–30: opowiadanie 10–12, przemówienie 8–10, rozprawka 7–9. Include the real CKE topics 2023–2026 and the informator topics (texts in `RESEARCH.md` §2, with `source`); the rest new, in CKE style, covering all `MotifId` groups at least once; ≥ 4 topics with `lekturaRule: "wskazana"`; ≥ 3 story topics with an extra constraint (przedmiot o niezwykłych właściwościach, sytuacja z ilustracji opisana słownie, spotkanie dwóch bohaterów).
- `modelEssays` 9–12: per form ≥ 3 `wzorcowe` (220–320 words, different set books) and ≥ 1 `przecietne` with typical flaws (streszczenie zamiast argumentu, jeden przykład, odtwórcza fabuła, brak wniosków, błędy interpunkcyjne).
- `phraseBank` 8–14 groups (wstęp, teza, wprowadzanie argumentu, przykład z lektury, wniosek cząstkowy, kontrargument, zakończenie, zwroty do słuchaczy, apel, czas i następstwo zdarzeń w opowiadaniu, nazywanie emocji, synonimy „powiedział").

## 6. Mock exams (schema §7)

| File | Literary passage | Non-literary passage | Essay topics | Level |
|---|---|---|---|---|
| `egzamin-probny-1.json` | epika: fragment of a public-domain set book (*Latarnik* or *Syzyfowe prace*) | popularnonaukowy, author's own | rozprawka + opowiadanie | exam level |
| `egzamin-probny-2.json` | epika or poezja **from outside the set-book list** (public domain) | publicystyczny, author's own | przemówienie + opowiadanie | slightly harder |
| `egzamin-probny-3.json` | dramat: fragment of *Zemsta* or *Balladyna* | popularnonaukowy/naukowy, author's own | przemówienie or rozprawka with a `wskazana` set book + opowiadanie with an extra constraint | hardest |

Each: 16–20 tasks, 25 + 20 points, blueprint constraints of schema §7, the three exams must not reuse set books for their "other set book" tasks, and must between them cover: word formation, parts of sentence, sentence types + transformation, participles, punctuation (insert commas), spelling, phraseology/dictionary, text of culture, ogłoszenie ×2 and zaproszenie ×1. Exam items are **not** used in module practice or review before the exam is taken.

## 7. Study plan (generated; template)

Exam: **10 May 2027**. Default start: Monday 30 Nov 2026 → 23 weeks. Suggested load: 5 days/week, 25–35 min; one longer block (60–90 min) at weekends from February for essays and mock exams.

| Phase | Weeks (default dates) | Content |
|---|---|---|
| 1. Fundamenty | 1–8 (30 Nov – 24 Jan; lighter over Christmas) | One language module and one set-book module in parallel: `ortografia-interpunkcja` + `lektury-dramat` → `skladnia` + `lektury-xx-wiek` → `czesci-mowy-fleksja` + `lektury-mickiewicz-kochanowski` → `tworzenie-wypowiedzi` (ogłoszenie, argumentacja). From week 3: one essay **plan** per week. |
| 2. Rozszerzanie | 9–17 (25 Jan – 28 Mar) | `lektury-proza-xix`, `slowotworstwo-slownictwo`, `teoria-literatury`, `lektury-klasy-4-6`, `czytanie-ze-zrozumieniem`, `lektury-motywy`. One full essay per week, alternating forms, self-assessed. **Egzamin próbny 1** in week 13 (around 27–28 Feb). |
| 3. Powtórki i arkusze | 18–23 (29 Mar – 9 May) | Daily reviews + mixed training on weakest subtopics; **Egzamin próbny 2** in week 20 (mid-April), **Egzamin próbny 3** in week 22 (around 1–2 May); two more timed essays; last 3 days: only reviews, set-book profiles, criteria checklist. |

Generator rule (when the start date differs): W = full weeks until the exam; phase 3 = last `max(3, round(0.25·W))` weeks; the 13 modules are spread in the order above over the remaining weeks (two parallel tracks: language/other and set books); mock exams at about 55%, 85% and 95% of the timeline; essays weekly from week 3 of the plan. Christmas-break weeks (≥ 4 days within 21 Dec – 6 Jan) are marked lighter: only the set-book track continues (language modules pause and are spread over the other weeks), plus an essay plan and a short-review item; no mock exam is placed there. The official dates are fixed (CKE communiqué of 20 Aug 2026).

## 8. Implementation milestones

| # | Milestone | Deliverables | Done when |
|---|---|---|---|
| M0 | Scaffold | Vite + React + TS strict, Vitest, Playwright, scripts, hash router, layout shell, `i18n/pl.ts`, CI-less local scripts | `npm run dev`, `build`, `test` work on a clean clone |
| M1 | Content contract | `schema.ts`, `validate.ts`, `validate:content`, `content.test.ts`; fixture module containing **every example from `CONTENT_SCHEMA.md`** (one per type), fixture exam and essay file (the abridged `"…"` examples completed by the implementer; fixtures live in `tests/fixtures/`, not in `src/content/`) | all schema examples pass validation; a set of deliberately broken fixtures fails with clear messages. **Content writers can start in parallel after M1.** |
| M2 | Engine | `grade.ts`, `normalize.ts`, `tokens.ts`, `words.ts`, `srs.ts`, `session.ts`, `examScore.ts`, progress store with export/import | ≥ 90% line coverage of `engine/`; unit tests for each type incl. edge cases (diacritics, proportional scoring, ≤ 180-word rule) |
| M3 | Exercises UI | RichText renderer, ExerciseShell, 13 exercise components, module page (Ściąga / Ćwiczenia / Lektury), session flow | every fixture exercise can be solved by keyboard and by touch; e2e test solves one of each type |
| M4 | Reviews + dashboard + lektury | Powtórki, Moje błędy, dashboard, lektury grid, motif browser, mixed training | SRS e2e with injected dates |
| M5 | Essay trainer | guides, topics, plan builder, editor, self-assessment, model essays, "Oceń tę pracę" | full flow e2e: pick topic → plan → write → self-assess → saved draft |
| M6 | Mock exam + study plan + settings | timed exam, autosave/resume, result page, history; plan generator and calendar; settings | exam e2e with a short fixture exam; resume after reload works |
| M7 | Content integration + polish | all 17 content files in place, validation green, quotas met; a11y pass; dark theme; build size check; README (PL) with run/deploy instructions | acceptance checklist below fully ticked |

Content production runs in parallel with M2–M6; each delivered file must pass `npm run validate:content` before merge, then a second agent reviews 20% of its items against `CONTENT_SCHEMA.md` §9 (correctness, single defensible answer, explanation quality).

## 9. Acceptance checklist (tester)

**Build and run**
- [ ] Clean clone: `npm install && npm run dev` starts without errors or console warnings; `npm run build` succeeds; `dist/` opened through `npm run preview` **and** from a sub-path (GitHub Pages style) works, including deep links and reload on any route.
- [ ] `npm test` green (unit + content validation); `npm run test:e2e` green; `tsc --noEmit` clean.
- [ ] No network requests at runtime other than the app's own static files.

**Content**
- [ ] 13 module files, `wypracowanie.json`, 3 exam files exist with the exact names of §5–6 and pass validation, including quotas (§5.0, schema §8.5) and all mandatory subtopics.
- [ ] Spot-check 10 random exercises per module: correct answer is right, explanation explains, Polish typography correct, no copied CKE text.
- [ ] All 21 set books of `RESEARCH.md` §4.1 have a `LekturaProfile`.
- [ ] Each mock exam totals 25 + 20 points and satisfies the blueprint.

**Exercises** (for each of the 13 types)
- [ ] Renders prompt, stimulus, markup (bold, italic, underline, line breaks, poems) correctly.
- [ ] Correct answer → correct verdict; wrong → wrong, with per-item marking and explanation.
- [ ] `fill_blank`: case-insensitive by default, whitespace-tolerant, diacritics strict with the "Prawie" hint, all `accepted` variants work.
- [ ] `insert_punctuation` / `find_error`: only exact sets are accepted; existing punctuation is not clickable.
- [ ] `ordering` usable with mouse, touch and keyboard.
- [ ] `open_answer`: model answer hidden until the learner submits text; rubric points sum correctly; ≥ 75% counts as correct.
- [ ] `reading`: passage stays accessible for every question; paragraph numbering when requested.

**Learning flow**
- [ ] Session of 10 items mixes subtopics and types; unseen items first; summary lists mistakes.
- [ ] Wrong item appears in Powtórki the next day (simulate date), moves boxes per §3.3, intervals 1/3/7/14/30; first-time-correct item is due in 7 days.
- [ ] Dashboard progress bars change after a session; weakest subtopics list is plausible; countdown shows days to 2027-05-10.
- [ ] Progress survives reload; export → reset → import restores everything; corrupted localStorage does not crash the app (falls back to empty state with a notice).

**Mock exam**
- [ ] 150-minute timer counts down, survives reload, auto-submits at 0; no feedback before submission.
- [ ] Scoring: all-or-nothing and proportional tasks per schema; open tasks self-graded; essay criteria form applies the automatic rules (≤ 180 words → criteria 4–8 zero; criterion 1 zero → total zero).
- [ ] Result page shows /45, %, part and area breakdown; attempt stored in history; wrong items can be sent to Powtórki.

**Essay trainer**
- [ ] Word counter matches schema §8.4 on tricky input (dashes, hyphenated words, numbers, multiple spaces, dialogue).
- [ ] Planner suggests set-book arguments matching the topic's motifs; warns about missing second work.
- [ ] Self-assessment total equals the sum of criteria; language table lookup correct for all 15 cells.
- [ ] Model essays display paragraph roles and notes; "Oceń tę pracę" compares her scores with the reference.

**Study plan**
- [ ] Generated plan ends on 10 May 2027, contains all modules, 3 mock exams and weekly essays; ticks follow real progress; "Przelicz plan" works after a simulated two-week gap.

**UX / a11y**
- [ ] Entire UI in correct Polish (diacritics, feminine forms), no leftover English strings.
- [ ] Usable at 360 px width and on desktop; light and dark theme; visible focus; all controls reachable by keyboard; text contrast AA; passages readable (line length ≤ 75 characters, serif or comfortable reading font).

## 10. Brief template for a content-writer agent

> You are writing ONE content file for a Polish 8th-grade exam trainer: `<path>`.
> Read, in this order: `docs/RESEARCH.md` (the exam), `docs/CONTENT_SCHEMA.md` (binding format — follow it literally), `docs/PLAN.md` §5.0 and the section for your file (counts, mandatory subtopic ids, special requirements).
> The learner is a native speaker and a good student: aim at difficulty 2–3, CKE wording, explanations that teach. All learner-facing text in Polish with correct typography.
> Do not copy CKE tasks or protected texts (schema §9.7). Verify every fact about set books and every grammar claim; drop any item you cannot verify.
> Output: the single JSON file, valid against the schema. Run `npm run validate:content` (if available) and fix every reported issue. Report: counts per type, per difficulty, per subtopic, and any item you were unsure about.
