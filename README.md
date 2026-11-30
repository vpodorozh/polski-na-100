# Polski na 100%

Aplikacja do nauki przed **egzaminem ósmoklasisty z języka polskiego** (poniedziałek, 10 maja 2027, godz. 9:00).
Działa w całości w przeglądarce: bez serwera, bez kont, bez wysyłania danych. Postępy zapisują się w `localStorage`
(z eksportem i importem pliku JSON w *Ustawieniach*).

## Co jest w środku

- **Pulpit** – odliczanie do egzaminu, zadania na dziś z planu, postęp modułów (przerobione / opanowane), najsłabsze tematy, trening mieszany.
- **Moduły** (13) – *Ściąga* (karty teorii z pułapkami), *Ćwiczenia* (sesje po 10 zadań: najpierw nowe, potem najsłabsze, przeplatane tematy i typy, rosnąca trudność), *Lektury* (profile książek).
- **13 typów ćwiczeń** – wybór jednej i wielu odpowiedzi, prawda/fałsz, dobieranie, luki, wybór formy, kolejność (przeciąganie i strzałki), znajdź błąd, wstaw przecinki, analiza zdania, tekst z pytaniami, odpowiedź otwarta z samooceną, fiszki. Po każdym zadaniu: werdykt, poprawna odpowiedź, wyjaśnienie i ściąga do tematu.
- **Powtórki** – system Leitnera (5 pudełek, 1/3/7/14/30 dni; w ostatnich 14 dniach przed egzaminem maks. 7 dni) i lista „Moje błędy”.
- **Lektury** – 21 lektur obowiązkowych + konteksty, profile (bohaterowie, plan wydarzeń, problematyka, motywy z argumentami, pułapki), quiz z lektury, przegląd motywów.
- **Trener wypracowań** – poradnik, kryteria CKE, bank zwrotów, tematy z filtrami, planer (argumenty z profili lektur, ostrzeżenia), edytor z licznikiem wyrazów (≤ 180 / 181–199 / ≥ 200) i stoperem, samoocena według 8 kryteriów CKE (z automatycznymi regułami), wzory z opisanymi akapitami i tryb „Oceń tę pracę”.
- **Egzaminy próbne** – 150 minut, nawigacja po zadaniach, autozapis i wznowienie po odświeżeniu, samoocena zadań otwartych i wypracowania, wynik /45 z podziałem na obszary, historia podejść, błędne zadania do powtórek.
- **Plan nauki** – tygodniowy plan do 10 maja 2027 (moduły, wypracowania, 3 egzaminy próbne), automatyczne odhaczanie, „Przelicz plan”.
- Jasny i ciemny motyw, obsługa klawiaturą, telefon od 360 px.

## Uruchomienie

Wymagany Node.js 20+.

```bash
npm install
npm run dev          # http://localhost:5173
```

## Polecenia

| Polecenie | Co robi |
|---|---|
| `npm run dev` | serwer deweloperski |
| `npm run build` | sprawdzenie typów, budowanie do `dist/` i raport rozmiaru (budżet: całość ≤ 1500 kB gzip) |
| `npm run preview` | podgląd zbudowanej wersji |
| `npm test` | testy jednostkowe (Vitest) + walidacja treści |
| `npm run test:coverage` | jak wyżej, z pokryciem kodu `src/engine/` |
| `npm run test:e2e` | testy end-to-end (Playwright, Chromium) na treściach testowych z `tests/fixtures/content` |
| `npm run validate:content` | walidacja plików treści (`src/content/**`) |
| `npm run lint` | `tsc --noEmit` |

Przed pierwszym `npm run test:e2e`: `npx playwright install chromium`.

### Walidacja treści

```bash
npm run validate:content                                         # wszystko w src/content
npm run validate:content -- src/content/modules/skladnia.json   # jeden plik
npm run validate:content -- --errors-only                        # bez ostrzeżeń o limitach
npm run validate:content -- --strict                             # ostrzeżenia też kończą się błędem
```

**BŁĄD** = naruszenie kontraktu z `docs/CONTENT_SCHEMA.md` (struktura, identyfikatory, odpowiedzi, typografia).
**UWAGA** = limity z `docs/PLAN.md` §5 (liczba ćwiczeń, proporcje typów i trudności, brakujące podtematy).

## Wdrożenie (pliki statyczne)

`npm run build` tworzy katalog `dist/` z samymi plikami statycznymi. Ścieżki są względne (`base: "./"`),
a routing działa na `#` (HashRouter), więc aplikacja działa **z dowolnego podkatalogu** i nie wymaga
przekierowań na serwerze – odświeżenie dowolnej strony zawsze działa.

**GitHub Pages**

Aplikacja jest opublikowana pod adresem: https://vpodorozh.github.io/polski-na-100/

Aby opublikować nową wersję (np. po zmianie treści):

```bash
npm run deploy      # buduje aplikację i wypycha dist/ na gałąź gh-pages
```

**Netlify** – polecenie budowania `npm run build`, katalog publikacji `dist` (albo przeciągnij `dist/` na app.netlify.com/drop).

**Dowolny serwer / pendrive** – skopiuj zawartość `dist/`; wystarczy serwer plików statycznych
(np. `npx serve dist`). Po załadowaniu aplikacja nie wykonuje żadnych zapytań sieciowych.

## Struktura

```
src/content/      schema.ts (typy), validate.ts (walidator), index.ts (ładowanie przez import.meta.glob),
                  labels.ts, criteria.ts, specs.ts (limity z PLAN.md), modules/*.json, exams/*.json, wypracowanie.json
src/engine/       ocenianie, normalizacja odpowiedzi, znaczniki, licznik wyrazów, SRS, sesje, punktacja egzaminu, postępy
src/plan/         generator planu nauki
src/exercises/    komponent dla każdego typu ćwiczenia + ExerciseCard
src/features/     pulpit, moduły, powtórki, lektury, wypracowanie, egzamin, plan, ustawienia
src/ui/           renderer RichText, wspólne elementy
src/i18n/pl.ts    teksty interfejsu
tests/            testy jednostkowe, fixtures, e2e
docs/             PLAN.md, CONTENT_SCHEMA.md, RESEARCH.md
```

## Dane i prywatność

Wszystkie postępy są przechowywane wyłącznie w przeglądarce (klucz `polish-exam/v1`). Jeśli zapis się uszkodzi,
aplikacja startuje od czystej karty i wyświetla komunikat – dlatego warto co jakiś czas zrobić eksport w *Ustawieniach*.

Do testów można podmienić „dzisiejszą” datę: `localStorage.setItem("polish-exam/today", "2027-04-30")` i odświeżyć stronę.
