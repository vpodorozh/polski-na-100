import type { Area, ExerciseType, LekturaId } from "./schema";

/** Targets from docs/PLAN.md §5 used by the validator for quota WARNINGS and the subtopic list. */
export interface ModuleSpec {
  id: string;
  title: string;
  area: Area;
  order: number;
  theory: [number, number];
  /** Top-level exercises (reading counted as 1). For czytanie: single items only. */
  exercises: [number, number];
  /** Mandatory and exhaustive subtopic ids. */
  subtopics: string[];
  /** Minimum count per type (top-level + reading questions). */
  requiredTypes?: Partial<Record<ExerciseType, number>>;
  /** Maximum count per type. */
  maxTypes?: Partial<Record<ExerciseType, number>>;
  /** Lektura profiles required in this module; value = min exercises per book. */
  lekturyProfiles?: Partial<Record<LekturaId, number>>;
  /** Type exempt from the "no type > 35%" rule. */
  dominantTypeAllowed?: ExerciseType;
  /** czytanie: number of reading sets. */
  readingSets?: [number, number];
}

const LEKTURY_COMMON = ["gatunki-i-konteksty", "rozpoznawanie-fragmentow", "argumentacja-z-lektury"];
const LEKTURY_TYPES: Partial<Record<ExerciseType, number>> = {
  ordering: 3, matching: 4, true_false: 8, open_answer: 10, reading: 2,
};

function lekturyModule(
  id: string, title: string, order: number, theory: [number, number], exercises: [number, number],
  books: Partial<Record<LekturaId, number>>, extraSubtopics: string[] = [],
): ModuleSpec {
  return {
    id, title, area: "lektury", order, theory, exercises,
    subtopics: [...Object.keys(books), ...LEKTURY_COMMON, ...extraSubtopics],
    requiredTypes: LEKTURY_TYPES,
    lekturyProfiles: books,
  };
}

export const MODULE_SPECS: ModuleSpec[] = [
  {
    id: "ortografia-interpunkcja", title: "Ortografia i interpunkcja", area: "jezykowe", order: 1,
    theory: [12, 15], exercises: [70, 80],
    subtopics: [
      "u-o-rz-z-h-ch", "nie-z-czesciami-mowy", "pisownia-laczna-i-rozdzielna", "wielka-i-mala-litera",
      "nosowki-i-koncowki", "zmiekczenia-i-dzwiecznosc", "przecinek-w-zdaniu-pojedynczym",
      "przecinek-w-zdaniu-zlozonym", "przecinek-a-imieslowy", "inne-znaki", "zapis-dialogu-i-cytatu",
      "bledy-w-wypracowaniu",
    ],
    requiredTypes: { inline_choice: 15, insert_punctuation: 15, find_error: 10, fill_blank: 6 },
  },
  {
    id: "czesci-mowy-fleksja", title: "Części mowy i odmiana wyrazów", area: "jezykowe", order: 2,
    theory: [10, 14], exercises: [55, 70],
    subtopics: [
      "rozpoznawanie-czesci-mowy", "czasownik-formy", "formy-nieosobowe", "strona-czynna-i-bierna",
      "imieslowy", "rzeczownik-i-przypadki", "przymiotnik-przyslowek-stopniowanie", "liczebnik", "zaimek",
      "nazwy-wlasne-odmiana",
    ],
    requiredTypes: { sentence_analysis: 8, fill_blank: 10, inline_choice: 8 },
  },
  {
    id: "skladnia", title: "Składnia", area: "jezykowe", order: 3, theory: [12, 15], exercises: [65, 80],
    subtopics: [
      "czesci-zdania", "rodzaje-podmiotu-i-orzeczenia", "zwiazki-wyrazow", "wypowiedzenie-zdanie-rownowaznik",
      "zdania-zlozone-wspolrzednie", "zdania-zlozone-podrzednie", "zdania-wielokrotnie-zlozone",
      "imieslowowy-rownowaznik", "przeksztalcenia", "mowa-zalezna-i-niezalezna", "wyrazy-poza-zdaniem-i-szyk",
    ],
    requiredTypes: { sentence_analysis: 14, fill_blank: 10, open_answer: 8 },
  },
  {
    id: "slowotworstwo-slownictwo", title: "Słowotwórstwo, słownictwo i style", area: "jezykowe", order: 4,
    theory: [12, 15], exercises: [60, 75],
    subtopics: [
      "wyraz-podstawowy-i-pochodny", "rodzaje-i-funkcje-formantow", "rodzina-wyrazow", "wyrazy-zlozone",
      "frazeologizmy", "znaczenie-wyrazow", "zroznicowanie-slownictwa", "style-jezykowe", "kultura-jezyka",
      "fonetyka-i-akcent", "slowniki",
    ],
  },
  {
    id: "teoria-literatury", title: "Teoria literatury i analiza wiersza", area: "literackie", order: 5,
    theory: [12, 15], exercises: [60, 75],
    subtopics: [
      "rodzaje-literackie", "gatunki-epickie", "gatunki-liryczne", "gatunki-dramatyczne-i-budowa-dramatu",
      "srodki-stylistyczne", "budowa-wiersza", "narracja-i-swiat-przedstawiony",
      "podmiot-liryczny-i-sytuacja-liryczna", "komizm-ironia-symbol-alegoria", "analiza-wiersza", "konteksty",
    ],
    requiredTypes: { reading: 6, matching: 8 },
  },
  {
    id: "czytanie-ze-zrozumieniem", title: "Czytanie ze zrozumieniem i teksty kultury", area: "literackie", order: 6,
    theory: [8, 10], exercises: [15, 20], readingSets: [14, 16], dominantTypeAllowed: "reading",
    subtopics: [
      "informacje-wprost-i-posrednio", "temat-i-glowna-mysl", "relacje-miedzy-akapitami", "fakt-i-opinia",
      "teza-argument-przyklad-w-tekscie", "srodki-jezykowe-w-tekscie", "streszczenie-i-parafraza",
      "gatunki-dziennikarskie-i-rodzaje-tekstow", "plakat-obraz-fotografia", "teatr-film-komiks",
    ],
  },
  {
    id: "tworzenie-wypowiedzi", title: "Argumentacja i formy wypowiedzi", area: "tworzenie", order: 7,
    theory: [10, 12], exercises: [50, 60],
    subtopics: [
      "teza-hipoteza-argument-przyklad", "rodzaje-argumentow-i-kontrargument", "wnioskowanie",
      "srodki-retoryczne-i-perswazja", "akapit-i-spojnosc", "styl-i-stosownosc", "bledy-jezykowe-w-tekscie",
      "ogloszenie", "zaproszenie", "krotka-odpowiedz-z-uzasadnieniem", "elementy-opowiadania",
    ],
    requiredTypes: { open_answer: 18, ordering: 8 },
  },
  lekturyModule("lektury-dramat", "Lektury: Zemsta, Balladyna, Dziady cz. II", 8, [8, 10], [60, 70],
    { zemsta: 14, balladyna: 14, "dziady-cz-2": 14 }),
  lekturyModule("lektury-mickiewicz-kochanowski", "Lektury: Pan Tadeusz, ballady i Kochanowski", 9, [10, 12], [65, 75],
    { "pan-tadeusz": 7, switezianka: 7, "reduta-ordona": 7, "kochanowski-fraszki": 7, "kochanowski-piesni": 7, "kochanowski-treny": 7 }),
  lekturyModule("lektury-proza-xix", "Lektury: Opowieść wigilijna, Latarnik, Quo vadis, Syzyfowe prace", 10, [8, 10], [60, 70],
    { "opowiesc-wigilijna": 14, latarnik: 7, "quo-vadis": 7, "syzyfowe-prace": 7 }),
  lekturyModule("lektury-xx-wiek", "Lektury: Kamienie na szaniec, Mały Książę, Artysta", 11, [8, 10], [55, 65],
    { "kamienie-na-szaniec": 22, "maly-ksiaze": 14, artysta: 7 }),
  lekturyModule("lektury-klasy-4-6", "Lektury z klas IV–VI i konteksty", 12, [11, 13], [60, 70],
    { "chlopcy-z-placu-broni": 14, hobbit: 14, "opowiesci-z-narnii": 14, "akademia-pana-kleksa": 14, "kajko-i-kokosz": 14, "mity-greckie": 7, biblia: 7 },
    ["bajki-i-inne-konteksty"]),
  {
    id: "lektury-motywy", title: "Motywy i argumenty — lektury przekrojowo", area: "lektury", order: 13,
    theory: [9, 11], exercises: [60, 70],
    subtopics: [
      "przyjazn-milosc-rodzina", "odwaga-poswiecenie-patriotyzm", "wina-kara-przemiana", "dobro-zlo-wladza",
      "dojrzewanie-marzenia-wytrwalosc", "dobor-lektury-do-tezy", "bohaterowie-porownania",
      "rozpoznawanie-fragmentow", "lektura-a-tekst-kultury",
    ],
    requiredTypes: { open_answer: 15, matching: 10, ordering: 4, flashcard: 6 },
    maxTypes: { flashcard: 9 },
  },
];

export const MODULE_SPEC_BY_ID: Record<string, ModuleSpec> = Object.fromEntries(MODULE_SPECS.map((s) => [s.id, s]));

export const EXAM_IDS = ["egzamin-probny-1", "egzamin-probny-2", "egzamin-probny-3"];
