/** fill_blank answer normalisation — CONTENT_SCHEMA.md §5.6 (exact algorithm). */
export function normalizeAnswer(input: string, caseSensitive = false): string {
  let t = input.normalize("NFC").replace(/[   ]/g, " ").replace(/’/g, "'");
  t = t.trim().replace(/\s+/g, " ");
  t = t.replace(/[.,]$/, "").trimEnd();
  if (!caseSensitive) t = t.toLocaleLowerCase("pl-PL");
  return t;
}

const DIACRITICS: Record<string, string> = {
  ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z",
  Ą: "A", Ć: "C", Ę: "E", Ł: "L", Ń: "N", Ó: "O", Ś: "S", Ź: "Z", Ż: "Z",
};

export function stripDiacritics(s: string): string {
  return s.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (c) => DIACRITICS[c] ?? c);
}

export type BlankVerdict = "correct" | "almost" | "wrong";

/** Compare a learner's input with the accepted answers. "almost" = differs only by Polish diacritics (counts as wrong). */
export function matchBlank(input: string, accepted: readonly string[], caseSensitive = false): BlankVerdict {
  const n = normalizeAnswer(input, caseSensitive);
  if (n === "") return "wrong";
  const norm = accepted.map((a) => normalizeAnswer(a, caseSensitive));
  if (norm.includes(n)) return "correct";
  const bare = stripDiacritics(n);
  if (norm.some((a) => stripDiacritics(a) === bare)) return "almost";
  return "wrong";
}
