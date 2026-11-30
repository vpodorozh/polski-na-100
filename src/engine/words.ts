/** Word counting — one rule for the whole app (CONTENT_SCHEMA.md §8.4). */
export function stripInlineMarkup(text: string): string {
  return text.replace(/\*\*|__|\*/g, "");
}

export function countWords(text: string): number {
  const t = stripInlineMarkup(text).trim();
  if (!t) return 0;
  return t.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Number of non-empty paragraphs (lines separated by at least one newline). */
export function countParagraphs(text: string): number {
  return text.split(/\n+/).filter((p) => p.trim().length > 0).length;
}

/** Count lines of verse (non-empty lines). */
export function countLines(text: string): number {
  return text.split("\n").filter((l) => l.trim().length > 0).length;
}

export type WordBand = "short" | "almost" | "ok";
/** red ≤ 180, amber 181–199, green ≥ 200 */
export function wordBand(n: number): WordBand {
  if (n <= 180) return "short";
  if (n < 200) return "almost";
  return "ok";
}
