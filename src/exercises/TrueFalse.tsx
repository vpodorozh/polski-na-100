import { useId } from "react";
import type { TrueFalse } from "../content/schema";
import type { TrueFalseAnswer } from "../engine/grade";
import { renderInline, plain } from "../ui/RichText";
import { t } from "../i18n/pl";
import { mark, type ExProps } from "./types";

export function TrueFalseEx({ ex, value, onChange, result }: ExProps<TrueFalse, TrueFalseAnswer>) {
  const base = useId();
  const v = value ?? ex.statements.map(() => null);
  const set = (i: number, b: boolean) => { const n = [...v]; n[i] = b; onChange(n); };
  return (
    <table className="tf">
      <thead>
        <tr><th scope="col">{t.ex.statement}</th><th scope="col" className="tf__h"><abbr title={t.ex.trueLong}>{t.ex.true}</abbr></th><th scope="col" className="tf__h"><abbr title={t.ex.falseLong}>{t.ex.false}</abbr></th></tr>
      </thead>
      <tbody>
        {ex.statements.map((s, i) => {
          const ok = result ? result.items[i]?.correct : undefined;
          return (
            <tr key={i} className={`tf__row${mark(ok)}`}>
              <td className="tf__text">
                {renderInline(s.text)}
                {result && !ok && <span className="tf__fix"> – poprawnie: <strong>{s.answer ? t.ex.true : t.ex.false}</strong></span>}
              </td>
              {[true, false].map((b) => (
                <td key={String(b)} className="tf__cell">
                  <label className={`tf__btn${v[i] === b ? " is-selected" : ""}`}>
                    <input type="radio" name={`${base}-${i}`} checked={v[i] === b} disabled={!!result} onChange={() => set(i, b)}
                      aria-label={`${plain(s.text)} – ${b ? t.ex.trueLong : t.ex.falseLong}`} />
                    <span aria-hidden="true">{b ? t.ex.true : t.ex.false}</span>
                  </label>
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
