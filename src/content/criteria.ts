/** The 8 CKE essay criteria (RESEARCH.md §3, Informator s. 9–16). Static data. */
import type { EssayScores } from "./schema";

export interface CriterionLevel { points: number; text: string }
export interface Criterion {
  key: keyof EssayScores;
  no: string;
  title: string;
  max: number;
  summary: string;
  levels: CriterionLevel[];
  /** story vs argumentative variants (criterion 2) */
  levelsStory?: CriterionLevel[];
}

export const CRITERIA: Criterion[] = [
  {
    key: "realizacjaTematu", no: "1", title: "Realizacja tematu wypowiedzi", max: 2,
    summary: "Forma zgodna z poleceniem, wszystkie elementy polecenia, cała praca na temat. 0 punktów tutaj oznacza 0 za całą pracę.",
    levels: [
      { points: 2, text: "Forma zgodna z poleceniem, uwzględnione wszystkie elementy polecenia, cała praca dotyczy tematu." },
      { points: 1, text: "Forma zgodna z poleceniem, ale pominięty jeden element polecenia albo fragmenty nie na temat." },
      { points: 0, text: "Forma niezgodna z poleceniem albo pominięte co najmniej dwa elementy polecenia." },
    ],
  },
  {
    key: "elementy", no: "2", title: "Elementy twórcze / retoryczne", max: 5,
    summary: "Opowiadanie: funkcjonalna narracja, urozmaicona fabuła, co najmniej 6 z 10 elementów, twórcze użycie lektury. Rozprawka i przemówienie: pogłębiona, uporządkowana argumentacja z przykładami.",
    levels: [
      { points: 5, text: "Pogłębiona argumentacja; argumenty zilustrowane trafnymi przykładami (lub przykłady w funkcji argumentów); argumenty uporządkowane, np. zhierarchizowane." },
      { points: 4, text: "Poziom pośredni między 5 a 3 punktami." },
      { points: 3, text: "Powierzchowna argumentacja; tylko część argumentów ma przykłady; częściowe uporządkowanie." },
      { points: 2, text: "Poziom pośredni między 3 a 1 punktem." },
      { points: 1, text: "Próba argumentowania; wyliczenie powierzchownie omówionych przykładów." },
      { points: 0, text: "Brak argumentacji." },
    ],
    levelsStory: [
      { points: 5, text: "Funkcjonalna narracja, logiczny układ zdarzeń, urozmaicona fabuła z co najmniej 6 elementami twórczymi; twórcze wykorzystanie treści lektury." },
      { points: 4, text: "Poziom pośredni między 5 a 3 punktami." },
      { points: 3, text: "Funkcjonalna narracja, prosta fabuła, co najmniej 4 elementy twórcze." },
      { points: 2, text: "Poziom pośredni między 3 a 1 punktem." },
      { points: 1, text: "Narracja częściowo funkcjonalna, prosta fabuła." },
      { points: 0, text: "Brak narracji albo fabuły." },
    ],
  },
  {
    key: "kompetencjeLiterackie", no: "3", title: "Kompetencje literackie i kulturowe", max: 2,
    summary: "Funkcjonalne wykorzystanie lektury obowiązkowej (i innego utworu, jeśli jest wymagany) bez błędów rzeczowych.",
    levels: [
      { points: 2, text: "Funkcjonalne wykorzystanie lektury obowiązkowej (i innego utworu, jeśli wymagany); poprawność rzeczowa." },
      { points: 1, text: "Wykorzystanie częściowo funkcjonalne; dopuszczalne 1–2 błędy rzeczowe." },
      { points: 0, text: "Brak funkcjonalnego wykorzystania lektury albo liczne błędy rzeczowe." },
    ],
  },
  {
    key: "kompozycja", no: "4", title: "Kompozycja tekstu", max: 2,
    summary: "Kompozycja zgodna z formą, wyodrębnione akapity, spójność i logika.",
    levels: [
      { points: 2, text: "Kompozycja zgodna z formą, graficznie wyodrębnione akapity, najwyżej jedna usterka (spójność albo logika albo podział na akapity)." },
      { points: 1, text: "Łącznie 2–3 usterki." },
      { points: 0, text: "Więcej usterek." },
    ],
  },
  {
    key: "styl", no: "5", title: "Styl", max: 2,
    summary: "Styl odpowiedni do treści i formy, jednolity.",
    levels: [
      { points: 2, text: "Styl odpowiedni do treści i formy, jednolity." },
      { points: 1, text: "Sporadyczne usterki stylistyczne." },
      { points: 0, text: "Styl nieodpowiedni lub niejednolity." },
    ],
  },
  {
    key: "jezyk", no: "6", title: "Język", max: 4,
    summary: "Punkty z tabeli: zakres środków językowych × liczba błędów językowych.",
    levels: [],
  },
  {
    key: "ortografia", no: "7", title: "Ortografia", max: 2,
    summary: "2 pkt: najwyżej 1 błąd; 1 pkt: 2–3 błędy; 0 pkt: 4 i więcej.",
    levels: [],
  },
  {
    key: "interpunkcja", no: "8", title: "Interpunkcja", max: 1,
    summary: "1 pkt: najwyżej 9 błędów; 0 pkt: 10 i więcej.",
    levels: [],
  },
];

export const LANGUAGE_RANGES = [
  { key: "szeroki", label: "szeroki (zróżnicowana składnia i słownictwo, frazeologia, precyzja)" },
  { key: "zadowalajacy", label: "zadowalający" },
  { key: "waski", label: "wąski" },
] as const;

export const ESSAY_RULES = [
  "Praca w całości nie na temat, nieczytelna albo bez rozwinięcia – 0 punktów.",
  "Brak jakiegokolwiek odwołania do lektury obowiązkowej wskazanej w poleceniu – 0 punktów za całość.",
  "Praca liczy 180 wyrazów lub mniej – oceniane są tylko kryteria 1–3 (kryteria 4–8 = 0).",
  "Samo przywołanie imienia bohatera nie jest funkcjonalnym wykorzystaniem utworu.",
  "Powieść obrazkowa, manga, scenariusz filmowy ani gra komputerowa nie są utworem literackim.",
  "Błąd ortograficzny powtórzony w tym samym wyrazie liczy się raz.",
];
