import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Flashcard, Reading, SubExercise } from "../content/schema";
import { grade, isAnswered, type AnyAnswer, type GradeResult } from "../engine/grade";
import { RichText, RichBlock, renderInline } from "../ui/RichText";
import { StimulusView, Collapsible, DifficultyDots, PassageView } from "../ui/bits";
import { theoryFor } from "../content/index";
import { TYPES } from "../content/labels";
import { t } from "../i18n/pl";
import { ExerciseBody } from "./ExerciseBody";
import { FlashcardEx } from "./OpenAnswer";
import type { OpenValue } from "./OpenAnswer";

export function Verdict({ r }: { r: GradeResult }) {
  const partly = !r.correct && r.correctItems > 0 && r.totalItems > 1;
  return (
    <p className={`verdict ${r.correct ? "verdict--ok" : partly ? "verdict--part" : "verdict--bad"}`}>
      <span aria-hidden="true">{r.correct ? "✓" : partly ? "◐" : "✗"}</span> {r.correct ? t.ex.correct : partly ? t.ex.partly : t.ex.wrong}
    </p>
  );
}

/** Text summary of the correct answer (shown in the feedback panel). */
export function AnswerSummary({ ex }: { ex: SubExercise }) {
  switch (ex.type) {
    case "single_choice": {
      const o = ex.options.find((x) => x.id === ex.answer);
      return <p>{ex.answer}. {o && renderInline(o.text)}</p>;
    }
    case "multiple_choice":
      return <ul>{ex.options.filter((o) => ex.answer.includes(o.id)).map((o) => <li key={o.id}>{o.id}. {renderInline(o.text)}</li>)}</ul>;
    case "true_false":
      return <ul>{ex.statements.map((s, i) => <li key={i}><strong>{s.answer ? t.ex.true : t.ex.false}</strong> – {renderInline(s.text)}</li>)}</ul>;
    case "matching":
      return <ul>{ex.left.map((l) => { const r = ex.right.find((x) => x.id === ex.answer[l.id]); return <li key={l.id}>{l.id}. {renderInline(l.text)} → {ex.answer[l.id]}. {r && renderInline(r.text)}</li>; })}</ul>;
    case "fill_blank":
      return <ul>{ex.blanks.map((b) => <li key={b.id}>{t.ex.gap(b.id)}: <strong>{b.accepted.join(" / ")}</strong></li>)}</ul>;
    case "inline_choice":
      return <ul>{ex.gaps.map((g) => <li key={g.id}>{t.ex.gap(g.id)}: <strong>{g.answer}</strong></li>)}</ul>;
    case "ordering": {
      const byId = Object.fromEntries(ex.items.map((i) => [i.id, i.text]));
      return <ol>{ex.answer.map((id) => <li key={id}>{renderInline(byId[id] ?? id)}</li>)}</ol>;
    }
    case "sentence_analysis":
      return <ul>{ex.segments.filter((s) => s.label).map((s, i) => <li key={i}>{s.text} – <strong>{s.label}</strong></li>)}</ul>;
    default:
      return null;
  }
}

export function TheoryLink({ moduleId, subtopic }: { moduleId?: string; subtopic: string }) {
  if (!moduleId) return null;
  const cards = theoryFor(moduleId, subtopic);
  if (!cards.length) return null;
  return (
    <Collapsible summary={t.ex.theory}>
      {cards.map((c) => (
        <section key={c.id} className="theory-mini">
          <h3>{c.title}</h3>
          <RichBlock text={c.body} />
        </section>
      ))}
    </Collapsible>
  );
}

export interface CardProps {
  exercise: SubExercise | Flashcard;
  moduleId?: string;
  onChecked: (r: GradeResult, answer: AnyAnswer | undefined) => void;
  onNext: () => void;
  nextLabel?: string;
  note?: ReactNode;
  showMeta?: boolean;
}

/** Practice shell: prompt, stimulus, hint, body, "Sprawdź" → feedback with explanation → "Dalej". */
export function ExerciseCard({ exercise: ex, moduleId, onChecked, onNext, nextLabel, note, showMeta = true }: CardProps) {
  const [answer, setAnswer] = useState<AnyAnswer | undefined>(undefined);
  const [result, setResult] = useState<GradeResult | undefined>(undefined);
  const [hint, setHint] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const feedbackRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (result) feedbackRef.current?.focus(); }, [result]);

  const check = (a: AnyAnswer | undefined = answer) => {
    const r = grade(ex, a);
    setResult(r);
    onChecked(r, a);
  };

  const isOpen = ex.type === "open_answer";
  const open = answer as OpenValue | undefined;
  let action: ReactNode = null;
  if (!result) {
    if (ex.type === "flashcard") action = null;
    else if (isOpen && !open?.revealed) {
      const ok = isAnswered(ex, answer);
      action = (
        <>
          <button type="button" className="btn btn--primary" disabled={!ok} onClick={() => setAnswer({ ...(open ?? { text: "", ticked: [] }), revealed: true })}>{t.ex.reveal}</button>
          {!ok && <p className="help">{t.ex.revealNeedsText}</p>}
        </>
      );
    } else if (isOpen) action = <button type="button" className="btn btn--primary" onClick={() => check()}>{t.ex.rubricDone}</button>;
    else {
      const ok = isAnswered(ex, answer);
      action = (
        <>
          <button type="button" className="btn btn--primary" disabled={!ok} aria-describedby={ok ? undefined : `need-${ex.id}`} onClick={() => check()}>{t.ex.check}</button>
          {!ok && <span id={`need-${ex.id}`} className="help">{t.ex.needAnswer}</span>}
        </>
      );
    }
  }

  return (
    <article className="card exercise" aria-labelledby={`q-${ex.id}`}>
      {showMeta && (
        <p className="exercise__meta">
          <span>{TYPES[ex.type]}</span> <DifficultyDots d={ex.difficulty} />
          {ex.source && <span className="exercise__source">{ex.source}</span>}
        </p>
      )}
      {ex.stimulus && <StimulusView s={ex.stimulus} />}
      {ex.type !== "flashcard" && <div id={`q-${ex.id}`} className="exercise__prompt"><RichText text={ex.prompt} /></div>}
      {ex.type === "flashcard" && <h2 id={`q-${ex.id}`} className="sr-only">Fiszka</h2>}
      <div className="exercise__body">
        {ex.type === "flashcard" ? (
          <FlashcardEx ex={ex} value={answer as never} result={result} flipped={flipped} onFlip={() => setFlipped(true)}
            onChange={(a) => { setAnswer(a); check(a); }} />
        ) : (
          <ExerciseBody ex={ex} value={answer} onChange={setAnswer} result={result} />
        )}
      </div>
      {ex.hint && !result && (
        hint ? <p className="hint"><strong>{t.ex.hint}:</strong> {renderInline(ex.hint)}</p>
          : <button type="button" className="btn btn--ghost btn--small" onClick={() => setHint(true)}>{t.ex.showHint}</button>
      )}
      <div className="exercise__actions">{action}</div>
      {result && (
        <div className="feedback" ref={feedbackRef} tabIndex={-1} role="status" aria-live="polite">
          <Verdict r={result} />
          {isOpen && <p className="num">{t.ex.selfScore(result.points, result.maxPoints)}</p>}
          {!result.correct && ex.type !== "flashcard" && !isOpen && ex.type !== "find_error" && ex.type !== "insert_punctuation" && (
            <div className="feedback__answer"><h2>{t.ex.correctAnswer}</h2><AnswerSummary ex={ex as SubExercise} /></div>
          )}
          {"explanation" in ex && ex.explanation && (
            <div className="feedback__expl"><h2>{t.ex.explanation}</h2><RichText text={ex.explanation} /></div>
          )}
          {note}
          <TheoryLink moduleId={moduleId} subtopic={ex.subtopic} />
          <div className="exercise__actions">
            <button type="button" className="btn btn--primary" onClick={onNext} autoFocus={false}>{nextLabel ?? t.ex.next}</button>
          </div>
        </div>
      )}
    </article>
  );
}

/** Reading set: passage stays available, questions one by one (each checked separately). */
export function ReadingCard({ exercise, questionIds, moduleId, onQuestionChecked, onDone, onAdvance, nextLabel }: {
  exercise: Reading; questionIds?: string[]; moduleId?: string;
  onQuestionChecked: (qid: string, r: GradeResult) => void; onDone: () => void; onAdvance?: () => void; nextLabel?: string;
}) {
  const qs = exercise.questions.filter((q) => !questionIds || questionIds.includes(q.id));
  const [i, setI] = useState(0);
  const [showPassage, setShowPassage] = useState(true);
  const q = qs[i];
  if (!q) return null;
  return (
    <div className="reading">
      <div className="reading__lead"><RichText text={exercise.prompt} /></div>
      <div className="reading__grid">
        <section className="reading__passage" aria-label={t.ex.passage}>
          <button type="button" className="btn btn--ghost btn--small reading__toggle" aria-expanded={showPassage} onClick={() => setShowPassage(!showPassage)}>
            {showPassage ? t.ex.hidePassage : t.ex.showPassage}
          </button>
          {showPassage && <PassageView passage={exercise.passage} />}
        </section>
        <section className="reading__questions">
          <p className="reading__count">{t.ex.question(i + 1, qs.length)}</p>
          <ExerciseCard
            key={q.id} exercise={q} moduleId={moduleId}
            onChecked={(r) => onQuestionChecked(q.id, r)}
            onNext={() => { if (i + 1 < qs.length) { setI(i + 1); onAdvance?.(); } else onDone(); }}
            nextLabel={i + 1 < qs.length ? t.ex.next : nextLabel}
          />
        </section>
      </div>
    </div>
  );
}
