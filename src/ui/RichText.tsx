/**
 * Renderer for the markup subset of CONTENT_SCHEMA.md §2.1.
 * Inline: **bold**, *italic*, __underline__, \n line break, \n\n paragraph.
 * Block (RichBlock): "## " heading, "- " / "1. " lists, "> " quote, "| a | b |" tables.
 */
import { Fragment, type ReactNode } from "react";

export interface InlineOptions {
  /** renders a {{n}} gap marker */
  gap?: (id: string) => ReactNode;
}

const INLINE_RE = /(\*\*|__|\*|\{\{\d+\}\}|\n)/;

/** Inline markup → React nodes. Unbalanced markers are rendered literally. */
export function renderInline(text: string, opts: InlineOptions = {}, keyPrefix = "i"): ReactNode[] {
  const parts = text.split(INLINE_RE).filter((p) => p !== "");
  // pre-scan for balance so stray markers stay literal
  const count = (m: string) => parts.filter((p) => p === m).length;
  const balanced = { "**": count("**") % 2 === 0, "__": count("__") % 2 === 0, "*": count("*") % 2 === 0 };
  const state = { b: false, i: false, u: false };
  const out: ReactNode[] = [];
  let k = 0;
  const wrap = (node: ReactNode): ReactNode => {
    let n = node;
    if (state.u) n = <u key={`${keyPrefix}u${k}`}>{n}</u>;
    if (state.i) n = <em key={`${keyPrefix}e${k}`}>{n}</em>;
    if (state.b) n = <strong key={`${keyPrefix}s${k}`}>{n}</strong>;
    return n;
  };
  for (const p of parts) {
    k++;
    if (p === "**" && balanced["**"]) { state.b = !state.b; continue; }
    if (p === "__" && balanced["__"]) { state.u = !state.u; continue; }
    if (p === "*" && balanced["*"]) { state.i = !state.i; continue; }
    if (p === "\n") { out.push(<br key={`${keyPrefix}br${k}`} />); continue; }
    const g = /^\{\{(\d+)\}\}$/.exec(p);
    if (g && opts.gap) { out.push(<Fragment key={`${keyPrefix}g${k}`}>{wrap(opts.gap(g[1]))}</Fragment>); continue; }
    out.push(<Fragment key={`${keyPrefix}t${k}`}>{wrap(p)}</Fragment>);
  }
  return out;
}

/** Strip markup for plain-text contexts (aria-labels, summaries). */
export function plain(text: string): string {
  return text.replace(/\*\*|__|\*/g, "").replace(/\{\{(\d+)\}\}/g, "…").replace(/\[\[([^|\]]*)\|[^\]]*\]\]/g, "$1").replace(/\{,\}/g, "");
}

export function RichText({ text, className, inline: inlineOnly, opts }: { text: string; className?: string; inline?: boolean; opts?: InlineOptions }) {
  if (inlineOnly) return <span className={className}>{renderInline(text, opts)}</span>;
  const paras = text.split(/\n{2,}/);
  if (paras.length === 1) return <p className={className ?? "rt"}>{renderInline(text, opts)}</p>;
  return (
    <div className={className ?? "rt"}>
      {paras.map((p, i) => <p key={i}>{renderInline(p, opts, `p${i}`)}</p>)}
    </div>
  );
}

type Block =
  | { kind: "h"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "quote"; lines: string[] }
  | { kind: "table"; rows: string[][]; header: boolean }
  | { kind: "p"; lines: string[] };

export function parseBlocks(text: string): Block[] {
  const lines = text.split("\n");
  const blocks: Block[] = [];
  const last = () => blocks[blocks.length - 1];
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.trim() === "") { blocks.push({ kind: "p", lines: [] }); continue; }
    let m: RegExpExecArray | null;
    if ((m = /^## (.*)$/.exec(line))) { blocks.push({ kind: "h", text: m[1] }); continue; }
    if ((m = /^- (.*)$/.exec(line))) {
      const l = last();
      if (l && l.kind === "ul") l.items.push(m[1]); else blocks.push({ kind: "ul", items: [m[1]] });
      continue;
    }
    if ((m = /^\d+\. (.*)$/.exec(line))) {
      const l = last();
      if (l && l.kind === "ol") l.items.push(m[1]); else blocks.push({ kind: "ol", items: [m[1]] });
      continue;
    }
    if ((m = /^> ?(.*)$/.exec(line))) {
      const l = last();
      if (l && l.kind === "quote") l.lines.push(m[1]); else blocks.push({ kind: "quote", lines: [m[1]] });
      continue;
    }
    if (/^\|.*\|$/.test(line)) {
      const cells = line.slice(1, -1).split("|").map((c) => c.trim());
      const l = last();
      const isSep = cells.every((c) => /^:?-{2,}:?$/.test(c));
      if (l && l.kind === "table") {
        if (isSep) l.header = true; else l.rows.push(cells);
      } else blocks.push({ kind: "table", rows: [cells], header: false });
      continue;
    }
    const l = last();
    if (l && l.kind === "p" && l.lines.length) l.lines.push(line); else blocks.push({ kind: "p", lines: [line] });
  }
  return blocks.filter((b) => !(b.kind === "p" && b.lines.length === 0));
}

export function RichBlock({ text, className }: { text: string; className?: string }) {
  const blocks = parseBlocks(text);
  return (
    <div className={className ?? "rt rb"}>
      {blocks.map((b, i) => {
        const key = `b${i}`;
        switch (b.kind) {
          case "h": return <h4 key={key}>{renderInline(b.text, {}, key)}</h4>;
          case "ul": return <ul key={key}>{b.items.map((it, j) => <li key={j}>{renderInline(it, {}, `${key}-${j}`)}</li>)}</ul>;
          case "ol": return <ol key={key}>{b.items.map((it, j) => <li key={j}>{renderInline(it, {}, `${key}-${j}`)}</li>)}</ol>;
          case "quote": return <blockquote key={key}>{renderInline(b.lines.join("\n"), {}, key)}</blockquote>;
          case "table": {
            const [head, ...body] = b.header ? b.rows : [undefined, ...b.rows];
            return (
              <div className="table-wrap" key={key}>
                <table>
                  {head && <thead><tr>{head.map((c, j) => <th key={j} scope="col">{renderInline(c, {}, `${key}h${j}`)}</th>)}</tr></thead>}
                  <tbody>{body.map((r, ri) => <tr key={ri}>{(r ?? []).map((c, j) => <td key={j}>{renderInline(c, {}, `${key}-${ri}-${j}`)}</td>)}</tr>)}</tbody>
                </table>
              </div>
            );
          }
          case "p": return <p key={key}>{renderInline(b.lines.join("\n"), {}, key)}</p>;
        }
      })}
    </div>
  );
}
