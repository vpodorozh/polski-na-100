/**
 * Content contract — types copied verbatim from docs/CONTENT_SCHEMA.md §3–§7.
 * Do not change field names or enum values without changing the schema document.
 */

export type PlainText = string;
export type RichText = string;
export type RichBlock = string;

export type Difficulty = 1 | 2 | 3;

export type Area = "lektury" | "literackie" | "jezykowe" | "tworzenie";

/** Optional material shown ABOVE the prompt of a single exercise. */
export interface Stimulus {
  kind: "tekst" | "wiersz" | "cytat" | "opis_obrazu" | "haslo_slownikowe";
  title?: PlainText;
  text: RichText;
  source?: PlainText;
}

/** A longer text with several tasks attached (reading exercise, exam). */
export interface Passage {
  id?: string;
  kind: "epika" | "poezja" | "dramat" | "nieliteracki";
  title: PlainText;
  author?: PlainText;
  source?: PlainText;
  text: RichText;
  numberParagraphs?: boolean;
  footnotes?: RichText[];
}

export type LekturaId =
  | "opowiesc-wigilijna" | "zemsta" | "kamienie-na-szaniec" | "dziady-cz-2" | "maly-ksiaze" | "balladyna"
  | "kochanowski-fraszki" | "kochanowski-piesni" | "kochanowski-treny"
  | "reduta-ordona" | "switezianka" | "pan-tadeusz" | "artysta" | "latarnik" | "quo-vadis" | "syzyfowe-prace"
  | "akademia-pana-kleksa" | "kajko-i-kokosz" | "opowiesci-z-narnii" | "chlopcy-z-placu-broni" | "hobbit"
  | "mity-greckie" | "biblia" | "bajki-krasickiego" | "katarynka" | "w-pustyni-i-w-puszczy" | "mikolajek"
  | "inne";

export type MotifId =
  | "przyjazn" | "milosc" | "rodzina" | "samotnosc"
  | "odwaga-i-bohaterstwo" | "poswiecenie" | "patriotyzm" | "tesknota-za-ojczyzna" | "wolnosc"
  | "wina-i-kara" | "dobro-i-zlo" | "sprawiedliwosc" | "wladza-i-ambicja" | "chciwosc-i-egoizm"
  | "przemiana-bohatera" | "dojrzewanie" | "odpowiedzialnosc" | "wiernosc-zasadom"
  | "marzenia-i-cele" | "nadzieja-i-wytrwalosc" | "pomoc-innym" | "cierpienie-i-strata"
  | "konflikt-i-zgoda" | "podroz" | "nauka-i-szkola" | "sila-wyobrazni-i-ksiazek" | "tradycja-i-obyczaj";

export const LEKTURA_IDS: readonly LekturaId[] = [
  "opowiesc-wigilijna", "zemsta", "kamienie-na-szaniec", "dziady-cz-2", "maly-ksiaze", "balladyna",
  "kochanowski-fraszki", "kochanowski-piesni", "kochanowski-treny",
  "reduta-ordona", "switezianka", "pan-tadeusz", "artysta", "latarnik", "quo-vadis", "syzyfowe-prace",
  "akademia-pana-kleksa", "kajko-i-kokosz", "opowiesci-z-narnii", "chlopcy-z-placu-broni", "hobbit",
  "mity-greckie", "biblia", "bajki-krasickiego", "katarynka", "w-pustyni-i-w-puszczy", "mikolajek",
  "inne",
];

export const MOTIF_IDS: readonly MotifId[] = [
  "przyjazn", "milosc", "rodzina", "samotnosc",
  "odwaga-i-bohaterstwo", "poswiecenie", "patriotyzm", "tesknota-za-ojczyzna", "wolnosc",
  "wina-i-kara", "dobro-i-zlo", "sprawiedliwosc", "wladza-i-ambicja", "chciwosc-i-egoizm",
  "przemiana-bohatera", "dojrzewanie", "odpowiedzialnosc", "wiernosc-zasadom",
  "marzenia-i-cele", "nadzieja-i-wytrwalosc", "pomoc-innym", "cierpienie-i-strata",
  "konflikt-i-zgoda", "podroz", "nauka-i-szkola", "sila-wyobrazni-i-ksiazek", "tradycja-i-obyczaj",
];

// ---------- §4 Module file ----------

export interface ModuleFile {
  schemaVersion: 1;
  kind: "module";
  id: string;
  title: PlainText;
  description: PlainText;
  area: Area;
  order: number;
  subtopics: Subtopic[];
  theory: TheoryCard[];
  exercises: Exercise[];
  lektury?: LekturaProfile[];
}

export interface Subtopic { id: string; title: PlainText; }

export interface TheoryCard {
  id: string;
  subtopic: string;
  title: PlainText;
  body: RichBlock;
  pitfalls?: RichText[];
}

export interface LekturaProfile {
  id: LekturaId;
  title: PlainText;
  author: PlainText;
  status: "obowiazkowa-calosc" | "obowiazkowa-fragmenty" | "kontekst";
  rodzaj: "epika" | "liryka" | "dramat";
  gatunek: PlainText;
  kontekst: RichText;
  czasAkcji: PlainText;
  miejsceAkcji: PlainText;
  bohaterowie: { name: PlainText; description: RichText }[];
  planWydarzen: RichText[];
  problematyka: RichText[];
  motifs: { motif: MotifId; argument: RichText; example: RichText }[];
  cytaty?: { text: RichText; comment: RichText }[];
  pulapki: RichText[];
}

// ---------- §5 Exercises ----------

export interface ExerciseBase {
  id: string;
  type: ExerciseType;
  subtopic: string;
  prompt: RichText;
  stimulus?: Stimulus;
  explanation: RichText;
  hint?: RichText;
  difficulty: Difficulty;
  tags: string[];
  lektury?: LekturaId[];
  points?: number;
  source?: PlainText;
}

export type ExerciseType =
  | "single_choice" | "multiple_choice" | "true_false" | "matching"
  | "fill_blank" | "inline_choice" | "ordering"
  | "find_error" | "insert_punctuation" | "sentence_analysis"
  | "reading" | "open_answer" | "flashcard";

export const EXERCISE_TYPES: readonly ExerciseType[] = [
  "single_choice", "multiple_choice", "true_false", "matching",
  "fill_blank", "inline_choice", "ordering",
  "find_error", "insert_punctuation", "sentence_analysis",
  "reading", "open_answer", "flashcard",
];

export type Exercise =
  | SingleChoice | MultipleChoice | TrueFalse | Matching
  | FillBlank | InlineChoice | Ordering
  | FindError | InsertPunctuation | SentenceAnalysis
  | Reading | OpenAnswer | Flashcard;

export interface SingleChoice extends ExerciseBase {
  type: "single_choice";
  options: { id: string; text: RichText }[];
  answer: string;
}

export interface MultipleChoice extends ExerciseBase {
  type: "multiple_choice";
  options: { id: string; text: RichText }[];
  answer: string[];
}

export interface TrueFalse extends ExerciseBase {
  type: "true_false";
  statements: { text: RichText; answer: boolean }[];
}

export interface Matching extends ExerciseBase {
  type: "matching";
  leftTitle?: PlainText;
  rightTitle?: PlainText;
  left: { id: string; text: RichText }[];
  right: { id: string; text: RichText }[];
  answer: Record<string, string>;
}

export interface FillBlank extends ExerciseBase {
  type: "fill_blank";
  text: RichText;
  blanks: { id: string; accepted: PlainText[]; placeholder?: PlainText }[];
  caseSensitive?: boolean;
}

export interface InlineChoice extends ExerciseBase {
  type: "inline_choice";
  text: RichText;
  gaps: { id: string; options: PlainText[]; answer: PlainText }[];
}

export interface Ordering extends ExerciseBase {
  type: "ordering";
  items: { id: string; text: RichText }[];
  answer: string[];
}

export interface FindError extends ExerciseBase {
  type: "find_error";
  text: RichText;
  showErrorCount?: boolean;
}

export interface InsertPunctuation extends ExerciseBase {
  type: "insert_punctuation";
  text: PlainText;
}

export interface SentenceAnalysis extends ExerciseBase {
  type: "sentence_analysis";
  labels: PlainText[];
  segments: { text: PlainText; label: PlainText | null }[];
}

export interface Reading extends ExerciseBase {
  type: "reading";
  passage: Passage;
  questions: SubExercise[];
}
export type SubExercise = Exclude<Exercise, Reading | Flashcard>;

export interface OpenAnswer extends ExerciseBase {
  type: "open_answer";
  modelAnswer: RichBlock;
  rubric: { text: RichText; points: number }[];
  altAnswers?: RichText[];
  minWords?: number;
}

export interface Flashcard extends Omit<ExerciseBase, "explanation" | "points"> {
  type: "flashcard";
  back: RichBlock;
}

// ---------- §6 Essay file ----------

export type EssayForm = "rozprawka" | "przemowienie" | "opowiadanie";

export interface EssayFile {
  schemaVersion: 1;
  kind: "essay";
  id: "wypracowanie";
  title: PlainText;
  description: PlainText;
  guides: EssayGuide[];
  topics: EssayTopic[];
  modelEssays: ModelEssay[];
  phraseBank: PhraseGroup[];
}

export interface EssayGuide {
  id: string;
  form: EssayForm | "wszystkie";
  title: PlainText;
  body: RichBlock;
  pitfalls?: RichText[];
}

export interface EssayTopic {
  id: string;
  form: EssayForm;
  prompt: RichText;
  requirements: RichText[];
  lekturaRule: "wybrana-obowiazkowa" | "wskazana";
  requiredLektura?: LekturaId;
  needsSecondWork: boolean;
  motifs: MotifId[];
  suggestedLektury: { lektura: LekturaId; why: RichText }[];
  planHints: RichText[];
  difficulty: Difficulty;
  source?: PlainText;
}

export type ParagraphRole =
  | "zwrot-do-adresatow" | "wstep" | "teza" | "argument" | "przyklad" | "wniosek-czastkowy"
  | "kontrargument" | "zakonczenie" | "apel"
  | "zawiazanie-akcji" | "opis" | "charakterystyka-bohatera" | "dialog" | "monolog" | "retrospekcja"
  | "rozwoj-akcji" | "zwrot-akcji" | "punkt-kulminacyjny" | "rozwiazanie-akcji" | "puenta";

export const PARAGRAPH_ROLES: readonly ParagraphRole[] = [
  "zwrot-do-adresatow", "wstep", "teza", "argument", "przyklad", "wniosek-czastkowy",
  "kontrargument", "zakonczenie", "apel",
  "zawiazanie-akcji", "opis", "charakterystyka-bohatera", "dialog", "monolog", "retrospekcja",
  "rozwoj-akcji", "zwrot-akcji", "punkt-kulminacyjny", "rozwiazanie-akcji", "puenta",
];

export interface EssayScores {
  realizacjaTematu: number;
  elementy: number;
  kompetencjeLiterackie: number;
  kompozycja: number;
  styl: number;
  jezyk: number;
  ortografia: number;
  interpunkcja: number;
}

export const ESSAY_SCORE_MAX: Readonly<Record<keyof EssayScores, number>> = {
  realizacjaTematu: 2,
  elementy: 5,
  kompetencjeLiterackie: 2,
  kompozycja: 2,
  styl: 2,
  jezyk: 4,
  ortografia: 2,
  interpunkcja: 1,
};

export interface ModelEssay {
  id: string;
  topicId: string;
  form: EssayForm;
  level: "wzorcowe" | "przecietne";
  paragraphs: { text: RichText; roles: ParagraphRole[]; note?: RichText }[];
  scores: EssayScores;
  commentary: RichBlock;
}

export interface PhraseGroup {
  id: string;
  form: EssayForm | "wszystkie";
  title: PlainText;
  phrases: PlainText[];
}

// ---------- §7 Exam file ----------

export interface ExamFile {
  schemaVersion: 1;
  kind: "exam";
  id: string;
  title: PlainText;
  description: PlainText;
  durationMinutes: 150;
  passages: [Passage, Passage];
  tasks: ExamTask[];
  essayTopics: [EssayTopic, EssayTopic];
}

export interface ExamTask {
  number: string;
  passageId?: string;
  points: number;
  scoring?: "all" | "proportional";
  exercise: SubExercise;
}

export type ContentFile = ModuleFile | EssayFile | ExamFile;
