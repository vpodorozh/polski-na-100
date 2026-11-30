/** Parsers for exercise markers: {{n}} gaps, [[wrong|right]] error markers, {,} comma slots. */

export type GapPiece = { kind: "text"; text: string } | { kind: "gap"; id: string };

export const GAP_RE = /\{\{(\d+)\}\}/g;

export function parseGaps(text: string): GapPiece[] {
  const out: GapPiece[] = [];
  let last = 0;
  for (const m of text.matchAll(GAP_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ kind: "text", text: text.slice(last, i) });
    out.push({ kind: "gap", id: m[1] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}

export function gapIds(text: string): string[] {
  return [...text.matchAll(GAP_RE)].map((m) => m[1]);
}

// ---------- find_error ----------

export const ERROR_MARKER_RE = /\[\[([^\[\]|]*)\|([^\[\]|]*)\]\]/g;

export interface ErrorToken {
  index: number;
  /** text shown to the learner (wrong variant), may include attached punctuation */
  text: string;
  /** whitespace that follows the token in the source (may contain \n) */
  after: string;
  isError: boolean;
  /** the token with corrections applied (only for error tokens) */
  corrected?: string;
}

const PH = "\u0000";

export function parseFindError(text: string): ErrorToken[] {
  const markers: { wrong: string; right: string }[] = [];
  const replaced = text.replace(ERROR_MARKER_RE, (_m, w: string, r: string) => {
    markers.push({ wrong: w, right: r });
    return `${PH}${markers.length - 1}${PH}`;
  });
  const parts = replaced.split(/(\s+)/);
  const tokens: ErrorToken[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const raw = parts[i];
    const after = parts[i + 1] ?? "";
    if (raw === "") {
      if (tokens.length && after) tokens[tokens.length - 1].after += after;
      continue;
    }
    const phRe = new RegExp(`${PH}(\\d+)${PH}`, "g");
    const isError = phRe.test(raw);
    const shown = raw.replace(new RegExp(`${PH}(\\d+)${PH}`, "g"), (_m, n: string) => markers[Number(n)].wrong);
    const corrected = raw.replace(new RegExp(`${PH}(\\d+)${PH}`, "g"), (_m, n: string) => markers[Number(n)].right);
    tokens.push({ index: tokens.length, text: shown, after, isError, ...(isError ? { corrected } : {}) });
  }
  return tokens;
}

export function errorMarkers(text: string): { wrong: string; right: string; index: number }[] {
  return [...text.matchAll(ERROR_MARKER_RE)].map((m) => ({ wrong: m[1], right: m[2], index: m.index ?? 0 }));
}

// ---------- insert_punctuation ----------

export interface PunctToken {
  index: number;
  text: string;
  after: string;
  /** true when there is a clickable slot between this token and the next one */
  slot: boolean;
  /** true when a comma is expected in that slot */
  comma: boolean;
}

const ENDS_WITH_PUNCT = /[.,;:!?…)\]”»"'–—-]$/;
const IS_PUNCT_TOKEN = /^[–—\-:;,.!?…)\]”»]+$/;

export function parsePunctuation(text: string): PunctToken[] {
  const parts = text.trim().split(/(\s+)/);
  const tokens: PunctToken[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    let raw = parts[i];
    const after = parts[i + 1] ?? "";
    let comma = false;
    if (raw.endsWith("{,}")) {
      comma = true;
      raw = raw.slice(0, -3);
    }
    tokens.push({ index: tokens.length, text: raw, after, slot: false, comma });
  }
  for (let i = 0; i < tokens.length - 1; i++) {
    const t = tokens[i];
    const next = tokens[i + 1];
    t.slot = t.comma || (!ENDS_WITH_PUNCT.test(t.text) && !IS_PUNCT_TOKEN.test(next.text));
  }
  return tokens;
}

/** Indices of slots where a comma is expected. */
export function commaSlots(text: string): number[] {
  return parsePunctuation(text).filter((t) => t.comma).map((t) => t.index);
}
