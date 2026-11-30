import { Fragment } from "react";
import type { FindError, InsertPunctuation } from "../content/schema";
import type { IndexSetAnswer } from "../engine/grade";
import { parseFindError, parsePunctuation, errorMarkers } from "../engine/tokens";
import { stripInlineMarkup } from "../engine/words";
import { t } from "../i18n/pl";
import type { ExProps } from "./types";

const Sep = ({ s }: { s: string }) => (s.includes("\n") ? <>{s.split("\n").slice(1).map((_, i) => <br key={i} />)}</> : <>{" "}</>);

export function FindErrorEx({ ex, value, onChange, result }: ExProps<FindError, IndexSetAnswer>) {
  const tokens = parseFindError(ex.text);
  const sel = new Set(value ?? []);
  const toggle = (i: number) => {
    const n = new Set(sel);
    if (n.has(i)) n.delete(i); else n.add(i);
    onChange([...n].sort((a, b) => a - b));
  };
  const count = errorMarkers(ex.text).length;
  return (
    <div className="tokens">
      <p className="help">{t.ex.errorHint}{ex.showErrorCount !== false && <> <strong>{t.ex.errorCount(count)}</strong></>}</p>
      <p className="tokens__text">
        {tokens.map((tok) => {
          const on = sel.has(tok.index);
          let cls = "tok";
          if (on) cls += " is-selected";
          if (result) cls += tok.isError ? (on ? " is-ok" : " is-missed") : on ? " is-bad" : "";
          return (
            <Fragment key={tok.index}>
              <button type="button" className={cls} aria-pressed={on} disabled={!!result} onClick={() => toggle(tok.index)}>
                {stripInlineMarkup(tok.text)}
              </button>
              <Sep s={tok.after} />
            </Fragment>
          );
        })}
      </p>
      {result && (
        <div className="corrections">
          <p><strong>{t.ex.corrections}</strong></p>
          <ul>{tokens.filter((x) => x.isError).map((x) => <li key={x.index}><s>{stripInlineMarkup(x.text)}</s> → <strong>{stripInlineMarkup(x.corrected ?? "")}</strong></li>)}</ul>
        </div>
      )}
    </div>
  );
}

export function InsertPunctuationEx({ ex, value, onChange, result }: ExProps<InsertPunctuation, IndexSetAnswer>) {
  const tokens = parsePunctuation(ex.text);
  const sel = new Set(value ?? []);
  const toggle = (i: number) => {
    const n = new Set(sel);
    if (n.has(i)) n.delete(i); else n.add(i);
    onChange([...n].sort((a, b) => a - b));
  };
  return (
    <div className="tokens tokens--punct">
      <p className="help">{t.ex.commaHint}</p>
      <p className="tokens__text">
        {tokens.map((tok, i) => {
          const next = tokens[i + 1];
          const on = sel.has(tok.index);
          let cls = "slot";
          if (on) cls += " is-on";
          if (result) cls += tok.comma ? (on ? " is-ok" : " is-missed") : on ? " is-bad" : "";
          return (
            <Fragment key={tok.index}>
              <span className="word">{tok.text}</span>
              {tok.slot && next ? (
                <button type="button" className={cls} aria-pressed={on} disabled={!!result} onClick={() => toggle(tok.index)} aria-label={t.ex.commaSlot(tok.text, next.text)}>
                  <span aria-hidden="true">{on || (result && tok.comma) ? "," : ""}</span>
                </button>
              ) : null}
              {next && <Sep s={tok.after} />}
            </Fragment>
          );
        })}
      </p>
      {result && !result.correct && (
        <p className="fix-line"><strong>{t.ex.correctAnswer}:</strong> {ex.text.replace(/\{,\}/g, ",")}</p>
      )}
    </div>
  );
}
