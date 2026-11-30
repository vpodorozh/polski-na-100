import { useId } from "react";
import type { SentenceAnalysis } from "../content/schema";
import type { SegmentsAnswer } from "../engine/grade";
import { t } from "../i18n/pl";
import { mark, type ExProps } from "./types";

export function SentenceAnalysisEx({ ex, value, onChange, result }: ExProps<SentenceAnalysis, SegmentsAnswer>) {
  const base = useId();
  const v = value ?? ex.segments.map(() => null);
  const set = (i: number, l: string) => { const n = [...v]; n[i] = l; onChange(n); };
  return (
    <div className="sa">
      <p className="sa__sentence" aria-hidden="true">
        {ex.segments.map((s, i) => <span key={i} className={s.label === null ? "sa__seg is-muted" : "sa__seg"}>{s.text} </span>)}
      </p>
      <ol className="sa__list">
        {ex.segments.map((s, i) => {
          if (s.label === null) return null;
          const ok = result ? v[i] === s.label : undefined;
          return (
            <li key={i} className={`sa__row${mark(ok)}`}>
              <fieldset>
                <legend className="sa__text">{s.text}</legend>
                <div className="chips">
                  {ex.labels.map((l) => (
                    <label key={l} className={`chip${v[i] === l ? " is-selected" : ""}${result && l === s.label ? " is-answer" : ""}`}>
                      <input type="radio" name={`${base}-${i}`} checked={v[i] === l} disabled={!!result} onChange={() => set(i, l)} aria-label={`${t.ex.segmentLabel(s.text)}: ${l}`} />
                      <span aria-hidden="true">{l}</span>
                    </label>
                  ))}
                </div>
                {result && !ok && <p className="fix">→ {s.label}</p>}
              </fieldset>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
