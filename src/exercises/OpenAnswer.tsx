import { useId } from "react";
import type { OpenAnswer, Flashcard } from "../content/schema";
import type { OpenAnswerValue, FlashcardAnswer } from "../engine/grade";
import { countWords } from "../engine/words";
import { RichBlock, RichText, renderInline } from "../ui/RichText";
import { t } from "../i18n/pl";
import type { ExProps } from "./types";

export interface OpenValue extends OpenAnswerValue { revealed?: boolean }

export function OpenAnswerEx({ ex, value, onChange, result, exam }: ExProps<OpenAnswer, OpenValue>) {
  const id = useId();
  const v: OpenValue = value ?? { text: "", ticked: [] };
  const words = countWords(v.text);
  const max = ex.rubric.reduce((s, r) => s + r.points, 0);
  const got = ex.rubric.reduce((s, r, i) => s + (v.ticked.includes(i) ? r.points : 0), 0);
  const toggle = (i: number) => onChange({ ...v, ticked: v.ticked.includes(i) ? v.ticked.filter((x) => x !== i) : [...v.ticked, i].sort() });
  return (
    <div className="open">
      <label htmlFor={id} className="sr-only">{t.ex.yourAnswer}</label>
      <textarea id={id} className="open__text" rows={ex.minWords && ex.minWords >= 40 ? 9 : 5} value={v.text}
        readOnly={!!v.revealed || !!result} placeholder={t.ex.writeHere}
        onChange={(e) => onChange({ ...v, text: e.target.value })} />
      <p className="open__count num" aria-live="polite">
        {t.common.words(words)}{ex.minWords ? ` (${t.ex.minWords(ex.minWords)})` : ""}
      </p>
      {v.revealed && !exam && (
        <div className="open__reveal">
          <section className="model">
            <h2 className="h-small">{t.ex.model}</h2>
            <RichBlock text={ex.modelAnswer} />
            {ex.altAnswers && ex.altAnswers.length > 0 && (
              <>
                <h2 className="h-small">{t.ex.alt}</h2>
                <ul>{ex.altAnswers.map((a, i) => <li key={i}>{renderInline(a)}</li>)}</ul>
              </>
            )}
          </section>
          <fieldset className="rubric">
            <legend>{t.ex.rubric}</legend>
            {ex.rubric.map((r, i) => (
              <label key={i} className="rubric__line">
                <input type="checkbox" checked={v.ticked.includes(i)} disabled={!!result} onChange={() => toggle(i)} />
                <span>{renderInline(r.text)} <span className="rubric__pts">({t.common.points(r.points)})</span></span>
              </label>
            ))}
            <p className="num">{t.ex.selfScore(got, max)}</p>
          </fieldset>
        </div>
      )}
    </div>
  );
}

export function FlashcardEx({ ex, value, onChange, result, flipped, onFlip }: ExProps<Flashcard, FlashcardAnswer> & { flipped: boolean; onFlip: () => void }) {
  return (
    <div className={`flash${flipped ? " is-flipped" : ""}`}>
      <div className="flash__front"><RichText text={ex.prompt} /></div>
      {flipped ? (
        <>
          <div className="flash__back"><RichBlock text={ex.back} /></div>
          {!result && (
            <div className="flash__rate">
              <button type="button" className="btn btn--ok" onClick={() => onChange({ known: true })} aria-pressed={value?.known === true}>{t.ex.know}</button>
              <button type="button" className="btn" onClick={() => onChange({ known: false })} aria-pressed={value?.known === false}>{t.ex.dontKnow}</button>
            </div>
          )}
        </>
      ) : (
        <button type="button" className="btn btn--primary" onClick={onFlip}>{t.ex.flip}</button>
      )}
    </div>
  );
}
