import type { FillBlank, InlineChoice } from "../content/schema";
import type { BlanksAnswer } from "../engine/grade";
import { RichText } from "../ui/RichText";
import { t } from "../i18n/pl";
import { mark, type ExProps } from "./types";

export function FillBlankEx({ ex, value, onChange, result }: ExProps<FillBlank, BlanksAnswer>) {
  const v = value ?? {};
  const gap = (id: string) => {
    const b = ex.blanks.find((x) => x.id === id);
    if (!b) return `{{${id}}}`;
    const item = result?.items.find((x) => x.key === id);
    const ok = item?.correct;
    const len = Math.max(6, ...b.accepted.map((a) => a.length)) + 2;
    return (
      <span className={`gap${mark(ok)}`}>
        <input
          type="text" className="gap__input" value={v[id] ?? ""} disabled={!!result} autoComplete="off" autoCapitalize="off" spellCheck={false}
          placeholder={b.placeholder ?? ""} aria-label={`${t.ex.gap(id)}${b.placeholder ? ` (${b.placeholder})` : ""}`}
          style={{ width: `${Math.min(len, 28)}ch` }}
          onChange={(e) => onChange({ ...v, [id]: e.target.value })}
        />
        {result && !ok && <span className="fix"> {b.accepted[0]}</span>}
        {item?.verdict === "almost" && <span className="almost" role="note"> {t.ex.almost}</span>}
      </span>
    );
  };
  return <div className="gaps"><RichText text={ex.text} opts={{ gap }} /></div>;
}

export function InlineChoiceEx({ ex, value, onChange, result }: ExProps<InlineChoice, BlanksAnswer>) {
  const v = value ?? {};
  const gap = (id: string) => {
    const g = ex.gaps.find((x) => x.id === id);
    if (!g) return `{{${id}}}`;
    const ok = result?.items.find((x) => x.key === id)?.correct;
    return (
      <span className={`gap${mark(ok)}`}>
        <select className="gap__select" value={v[id] ?? ""} disabled={!!result} aria-label={t.ex.gap(id)} onChange={(e) => onChange({ ...v, [id]: e.target.value })}>
          <option value="">{t.ex.choose}</option>
          {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        {result && !ok && <span className="fix"> {g.answer}</span>}
      </span>
    );
  };
  return <div className="gaps"><RichText text={ex.text} opts={{ gap }} /></div>;
}
