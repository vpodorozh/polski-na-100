import type { Area, EssayForm, ExerciseType, LekturaId, MotifId, ParagraphRole } from "./schema";

export type LekturaStatus = "obowiazkowa-calosc" | "obowiazkowa-fragmenty" | "kontekst";

export interface LekturaInfo { title: string; author: string; status: LekturaStatus; klasy: "VII–VIII" | "IV–VI" | "kontekst" }

export const LEKTURY: Record<Exclude<LekturaId, "inne">, LekturaInfo> = {
  "opowiesc-wigilijna": { title: "Opowieść wigilijna", author: "Charles Dickens", status: "obowiazkowa-calosc", klasy: "VII–VIII" },
  zemsta: { title: "Zemsta", author: "Aleksander Fredro", status: "obowiazkowa-calosc", klasy: "VII–VIII" },
  "kamienie-na-szaniec": { title: "Kamienie na szaniec", author: "Aleksander Kamiński", status: "obowiazkowa-calosc", klasy: "VII–VIII" },
  "dziady-cz-2": { title: "Dziady część II", author: "Adam Mickiewicz", status: "obowiazkowa-calosc", klasy: "VII–VIII" },
  "maly-ksiaze": { title: "Mały Książę", author: "Antoine de Saint-Exupéry", status: "obowiazkowa-calosc", klasy: "VII–VIII" },
  balladyna: { title: "Balladyna", author: "Juliusz Słowacki", status: "obowiazkowa-calosc", klasy: "VII–VIII" },
  "kochanowski-fraszki": { title: "Fraszki (wybór)", author: "Jan Kochanowski", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "kochanowski-piesni": { title: "Pieśni (wybrana pieśń)", author: "Jan Kochanowski", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "kochanowski-treny": { title: "Treny VII i VIII", author: "Jan Kochanowski", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "reduta-ordona": { title: "Reduta Ordona", author: "Adam Mickiewicz", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  switezianka: { title: "Świtezianka", author: "Adam Mickiewicz", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "pan-tadeusz": { title: "Pan Tadeusz (księgi I, II, IV, X, XI, XII)", author: "Adam Mickiewicz", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  artysta: { title: "Artysta", author: "Sławomir Mrożek", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  latarnik: { title: "Latarnik", author: "Henryk Sienkiewicz", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "quo-vadis": { title: "Quo vadis (fragmenty)", author: "Henryk Sienkiewicz", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "syzyfowe-prace": { title: "Syzyfowe prace (fragmenty)", author: "Stefan Żeromski", status: "obowiazkowa-fragmenty", klasy: "VII–VIII" },
  "akademia-pana-kleksa": { title: "Akademia Pana Kleksa", author: "Jan Brzechwa", status: "obowiazkowa-calosc", klasy: "IV–VI" },
  "kajko-i-kokosz": { title: "Kajko i Kokosz. Szkoła latania", author: "Janusz Christa", status: "obowiazkowa-calosc", klasy: "IV–VI" },
  "opowiesci-z-narnii": { title: "Opowieści z Narnii. Lew, czarownica i stara szafa", author: "C.S. Lewis", status: "obowiazkowa-calosc", klasy: "IV–VI" },
  "chlopcy-z-placu-broni": { title: "Chłopcy z Placu Broni", author: "Ferenc Molnár", status: "obowiazkowa-calosc", klasy: "IV–VI" },
  hobbit: { title: "Hobbit, czyli tam i z powrotem", author: "J.R.R. Tolkien", status: "obowiazkowa-calosc", klasy: "IV–VI" },
  "mity-greckie": { title: "Mity greckie", author: "—", status: "kontekst", klasy: "kontekst" },
  biblia: { title: "Biblia (wybrane fragmenty)", author: "—", status: "kontekst", klasy: "kontekst" },
  "bajki-krasickiego": { title: "Bajki", author: "Ignacy Krasicki", status: "kontekst", klasy: "kontekst" },
  katarynka: { title: "Katarynka", author: "Bolesław Prus", status: "kontekst", klasy: "kontekst" },
  "w-pustyni-i-w-puszczy": { title: "W pustyni i w puszczy", author: "Henryk Sienkiewicz", status: "kontekst", klasy: "kontekst" },
  mikolajek: { title: "Mikołajek (wybór)", author: "René Goscinny, Jean-Jacques Sempé", status: "kontekst", klasy: "kontekst" },
};

export function lekturaTitle(id: string): string {
  if (id === "inne") return "inny utwór";
  return (LEKTURY as Record<string, LekturaInfo>)[id]?.title ?? id;
}

export const STATUS_LABEL: Record<LekturaStatus, string> = {
  "obowiazkowa-calosc": "obowiązkowa – całość",
  // status is used both for short works read whole (ballads, Treny, short stories) and for excerpts
  "obowiazkowa-fragmenty": "obowiązkowa (krótki utwór / fragmenty)",
  kontekst: "kontekst",
};

/** Finer scope for "obowiazkowa-fragmenty" set books, so the label says what she actually has to read. */
const SCOPE_LABEL: Record<string, string> = {
  "kochanowski-treny": "obowiązkowa – krótkie utwory w całości",
  "reduta-ordona": "obowiązkowa – krótki utwór w całości",
  switezianka: "obowiązkowa – krótki utwór w całości",
  artysta: "obowiązkowa – krótki utwór w całości",
  latarnik: "obowiązkowa – krótki utwór w całości",
  "kochanowski-fraszki": "obowiązkowa – wybrane utwory",
  "kochanowski-piesni": "obowiązkowa – wybrany utwór",
  "pan-tadeusz": "obowiązkowa – fragmenty (wybrane księgi)",
  "quo-vadis": "obowiązkowa – fragmenty",
  "syzyfowe-prace": "obowiązkowa – fragmenty",
};

/** Display label for a set book's status, derived from its id when the generic label would mislead. */
export function statusLabel(id: string, status: LekturaStatus): string {
  return (status === "obowiazkowa-fragmenty" && SCOPE_LABEL[id]) || STATUS_LABEL[status];
}

export const MOTIFS: Record<MotifId, string> = {
  przyjazn: "przyjaźń", milosc: "miłość", rodzina: "rodzina", samotnosc: "samotność",
  "odwaga-i-bohaterstwo": "odwaga i bohaterstwo", poswiecenie: "poświęcenie", patriotyzm: "patriotyzm",
  "tesknota-za-ojczyzna": "tęsknota za ojczyzną", wolnosc: "wolność",
  "wina-i-kara": "wina i kara", "dobro-i-zlo": "dobro i zło", sprawiedliwosc: "sprawiedliwość",
  "wladza-i-ambicja": "władza i ambicja", "chciwosc-i-egoizm": "chciwość i egoizm",
  "przemiana-bohatera": "przemiana bohatera", dojrzewanie: "dojrzewanie", odpowiedzialnosc: "odpowiedzialność",
  "wiernosc-zasadom": "wierność zasadom", "marzenia-i-cele": "marzenia i cele",
  "nadzieja-i-wytrwalosc": "nadzieja i wytrwałość", "pomoc-innym": "pomoc innym",
  "cierpienie-i-strata": "cierpienie i strata", "konflikt-i-zgoda": "konflikt i zgoda", podroz: "podróż",
  "nauka-i-szkola": "nauka i szkoła", "sila-wyobrazni-i-ksiazek": "siła wyobraźni i książek",
  "tradycja-i-obyczaj": "tradycja i obyczaj",
};

/** Motif → subtopic of lektury-motywy used for "quiz z motywu". */
export const MOTIF_QUIZ_SUBTOPIC: Partial<Record<MotifId, string>> = {
  przyjazn: "przyjazn-milosc-rodzina", milosc: "przyjazn-milosc-rodzina", rodzina: "przyjazn-milosc-rodzina",
  "odwaga-i-bohaterstwo": "odwaga-poswiecenie-patriotyzm", poswiecenie: "odwaga-poswiecenie-patriotyzm",
  patriotyzm: "odwaga-poswiecenie-patriotyzm", "tesknota-za-ojczyzna": "odwaga-poswiecenie-patriotyzm",
  "wina-i-kara": "wina-kara-przemiana", "przemiana-bohatera": "wina-kara-przemiana",
  "dobro-i-zlo": "dobro-zlo-wladza", "wladza-i-ambicja": "dobro-zlo-wladza", "chciwosc-i-egoizm": "dobro-zlo-wladza",
  dojrzewanie: "dojrzewanie-marzenia-wytrwalosc", "marzenia-i-cele": "dojrzewanie-marzenia-wytrwalosc",
  "nadzieja-i-wytrwalosc": "dojrzewanie-marzenia-wytrwalosc",
};

export const ROLES: Record<ParagraphRole, string> = {
  "zwrot-do-adresatow": "zwrot do adresatów", wstep: "wstęp", teza: "teza", argument: "argument", przyklad: "przykład",
  "wniosek-czastkowy": "wniosek cząstkowy", kontrargument: "kontrargument", zakonczenie: "zakończenie", apel: "apel",
  "zawiazanie-akcji": "zawiązanie akcji", opis: "opis", "charakterystyka-bohatera": "charakterystyka bohatera",
  dialog: "dialog", monolog: "monolog", retrospekcja: "retrospekcja", "rozwoj-akcji": "rozwój akcji",
  "zwrot-akcji": "zwrot akcji", "punkt-kulminacyjny": "punkt kulminacyjny", "rozwiazanie-akcji": "rozwiązanie akcji",
  puenta: "puenta",
};

/** colour group for paragraph roles (CSS class suffix) */
export const ROLE_GROUP: Record<ParagraphRole, "a" | "b" | "c" | "d" | "e"> = {
  "zwrot-do-adresatow": "e", wstep: "a", teza: "a", argument: "b", przyklad: "c", "wniosek-czastkowy": "d",
  kontrargument: "b", zakonczenie: "a", apel: "e",
  "zawiazanie-akcji": "a", opis: "c", "charakterystyka-bohatera": "c", dialog: "e", monolog: "e", retrospekcja: "d",
  "rozwoj-akcji": "b", "zwrot-akcji": "d", "punkt-kulminacyjny": "d", "rozwiazanie-akcji": "a", puenta: "e",
};

export const AREAS: Record<Area, string> = {
  lektury: "Lektury", literackie: "Kształcenie literackie", jezykowe: "Kształcenie językowe", tworzenie: "Tworzenie wypowiedzi",
};

export const EXAM_AREAS: Record<string, string> = {
  czytanie: "Czytanie i teksty kultury", lektura: "Lektury", jezyk: "Kształcenie językowe",
  tworzenie: "Tworzenie wypowiedzi", "forma-uzytkowa": "Forma użytkowa", inne: "Inne",
};

export const FORMS: Record<EssayForm, string> = { rozprawka: "rozprawka", przemowienie: "przemówienie", opowiadanie: "opowiadanie" };

export const TYPES: Record<ExerciseType, string> = {
  single_choice: "wybór jednej odpowiedzi", multiple_choice: "wybór wielu odpowiedzi", true_false: "prawda / fałsz",
  matching: "dobieranie", fill_blank: "uzupełnianie luk", inline_choice: "wybór formy", ordering: "kolejność",
  find_error: "znajdź błąd", insert_punctuation: "wstaw przecinki", sentence_analysis: "analiza zdania",
  reading: "tekst i zadania", open_answer: "odpowiedź otwarta", flashcard: "fiszka",
};

export const STORY_ELEMENTS = [
  "opis", "charakterystyka bohatera", "czas akcji", "miejsce akcji", "zwrot akcji",
  "puenta", "punkt kulminacyjny", "dialog", "monolog", "retrospekcja",
];
