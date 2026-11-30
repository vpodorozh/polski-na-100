import { useId } from "react";
import type { MultipleChoice, SingleChoice } from "../content/schema";
import type { MultipleAnswer, SingleAnswer } from "../engine/grade";
import { renderInline } from "../ui/RichText";
import { mark, type ExProps } from "./types";

export function SingleChoiceEx({ ex, value, onChange, result }: ExProps<SingleChoice, SingleAnswer>) {
  const name = useId();
  return (
    <fieldset className="choices">
      <legend className="sr-only">Wybierz jedną odpowiedź</legend>
      {ex.options.map((o) => {
        const checked = value === o.id;
        const ok = result ? (o.id === ex.answer ? true : checked ? false : undefined) : undefined;
        return (
          <label key={o.id} className={`choice${checked ? " is-selected" : ""}${mark(ok)}`}>
            <input type="radio" name={name} value={o.id} checked={checked} disabled={!!result} onChange={() => onChange(o.id)} />
            <span className="choice__letter" aria-hidden="true">{o.id}</span>
            <span className="choice__text"><span className="sr-only">{o.id}. </span>{renderInline(o.text)}</span>
            {ok !== undefined && <span className="choice__mark" aria-label={ok ? "poprawna" : "błędna"}>{ok ? "✓" : "✗"}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}

export function MultipleChoiceEx({ ex, value, onChange, result }: ExProps<MultipleChoice, MultipleAnswer>) {
  const sel = new Set(value ?? []);
  const toggle = (id: string) => {
    const n = new Set(sel);
    if (n.has(id)) n.delete(id); else n.add(id);
    onChange(ex.options.map((o) => o.id).filter((x) => n.has(x)));
  };
  return (
    <fieldset className="choices">
      <legend className="sr-only">Zaznacz wszystkie poprawne odpowiedzi</legend>
      {ex.options.map((o) => {
        const checked = sel.has(o.id);
        const should = ex.answer.includes(o.id);
        const ok = result ? (should ? true : checked ? false : undefined) : undefined;
        return (
          <label key={o.id} className={`choice choice--multi${checked ? " is-selected" : ""}${mark(ok)}`}>
            <input type="checkbox" checked={checked} disabled={!!result} onChange={() => toggle(o.id)} />
            <span className="choice__letter" aria-hidden="true">{o.id}</span>
            <span className="choice__text"><span className="sr-only">{o.id}. </span>{renderInline(o.text)}</span>
            {ok !== undefined && <span className="choice__mark" aria-label={ok ? "poprawna" : "błędna"}>{ok ? "✓" : "✗"}</span>}
          </label>
        );
      })}
    </fieldset>
  );
}
