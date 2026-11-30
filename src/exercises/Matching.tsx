import type { Matching } from "../content/schema";
import type { MatchingAnswer } from "../engine/grade";
import { renderInline, plain } from "../ui/RichText";
import { t } from "../i18n/pl";
import { mark, type ExProps } from "./types";

export function MatchingEx({ ex, value, onChange, result }: ExProps<Matching, MatchingAnswer>) {
  const v = value ?? {};
  const used = new Set(Object.values(v));
  const set = (l: string, r: string) => {
    const n: MatchingAnswer = { ...v };
    for (const k of Object.keys(n)) if (n[k] === r && k !== l) delete n[k];
    if (r) n[l] = r; else delete n[l];
    onChange(n);
  };
  return (
    <div className="matching">
      <div className="matching__right" aria-label={ex.rightTitle ?? t.ex.right}>
        {ex.rightTitle && <p className="matching__title">{ex.rightTitle}</p>}
        <ul>
          {ex.right.map((r) => (
            <li key={r.id} className={used.has(r.id) ? "is-used" : ""}>
              <span className="choice__letter" aria-hidden="true">{r.id}</span> {renderInline(r.text)}
            </li>
          ))}
        </ul>
      </div>
      <div className="matching__left">
        {ex.leftTitle && <p className="matching__title">{ex.leftTitle}</p>}
        <ol>
          {ex.left.map((l, i) => {
            const ok = result ? result.items[i]?.correct : undefined;
            return (
              <li key={l.id} className={`matching__row${mark(ok)}`}>
                <span className="matching__num" aria-hidden="true">{l.id}.</span>
                <span className="matching__text">{renderInline(l.text)}</span>
                <select
                  value={v[l.id] ?? ""} disabled={!!result} onChange={(e) => set(l.id, e.target.value)}
                  aria-label={`${l.id}. ${plain(l.text)} – ${t.ex.pick}`}
                >
                  <option value="">{t.ex.choose}</option>
                  {ex.right.map((r) => (
                    <option key={r.id} value={r.id}>{r.id}. {plain(r.text).slice(0, 60)}{used.has(r.id) && v[l.id] !== r.id ? " (użyte)" : ""}</option>
                  ))}
                </select>
                {result && !ok && <span className="fix">→ {ex.answer[l.id]}</span>}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
