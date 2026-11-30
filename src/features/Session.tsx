import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type { Exercise } from "../content/schema";
import type { GradeResult } from "../engine/grade";
import { composeMistakes, composeMixed, composePractice, composeReview, unitSize, type SessionUnit } from "../engine/session";
import { recordAnswer } from "../engine/progress";
import { today } from "../engine/dates";
import { content, subtopicTitle } from "../content/index";
import { lekturaTitle, MOTIFS } from "../content/labels";
import { useStore } from "../store/store";
import { ExerciseCard, ReadingCard } from "../exercises/ExerciseCard";
import { PageTitle, Empty } from "../ui/bits";
import { plain } from "../ui/RichText";
import { t } from "../i18n/pl";

interface Outcome { unit: SessionUnit; key: string; correct: boolean; prompt: string }

export function SessionRunner({ units: initial, title, requeue = true, record = true, backTo }: {
  units: SessionUnit[]; title: string; requeue?: boolean; record?: boolean; backTo: string;
}) {
  const { update } = useStore();
  const [queue, setQueue] = useState<{ unit: SessionUnit; retry?: boolean }[]>(() => initial.map((unit) => ({ unit })));
  const [idx, setIdx] = useState(0);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [retryRun, setRetryRun] = useState<SessionUnit[] | null>(null);
  const [requeuedNote, setRequeuedNote] = useState(false);
  /** the question on screen has been checked (feedback visible) */
  const [shownChecked, setShownChecked] = useState(false);
  const total = useMemo(() => initial.reduce((n, u) => n + unitSize(u), 0), [initial]);

  if (retryRun) return <SessionRunner key={retryRun.length + "r"} units={retryRun} title={t.session.retryMistakes} record={false} backTo={backTo} />;

  if (initial.length === 0) {
    return (
      <div className="page">
        <PageTitle title={title}>{title}</PageTitle>
        <Empty>{t.session.empty}</Empty>
        <Link className="btn" to={backTo}>{t.common.back}</Link>
      </div>
    );
  }

  const current = queue[idx];
  const done = !current;
  const answeredItems = outcomes.filter((o, i, all) => all.findIndex((x) => x.key === o.key) === i).length;

  const onChecked = (unit: SessionUnit, key: string, r: GradeResult, prompt: string, isRetry: boolean) => {
    setShownChecked(true);
    if (record && !isRetry) update((p) => recordAnswer(p, key, r.correct, today()));
    if (!isRetry) setOutcomes((o) => [...o, { unit, key, correct: r.correct, prompt }]);
    if (requeue && !r.correct && !isRetry) {
      const again: SessionUnit = unit.exercise.type === "reading" ? { ...unit, questionIds: [key] } : unit;
      setQueue((q) => [...q, { unit: again, retry: true }]);
      setRequeuedNote(true);
    } else setRequeuedNote(false);
  };
  const next = () => { setRequeuedNote(false); setShownChecked(false); setIdx((i) => i + 1); window.scrollTo({ top: 0 }); };

  if (done) {
    const correct = outcomes.filter((o) => o.correct).length;
    const mistakes = outcomes.filter((o) => !o.correct);
    const mistakeUnits: SessionUnit[] = [];
    for (const m of mistakes) {
      if (m.unit.exercise.type === "reading") {
        const ex = mistakeUnits.find((u) => u.exercise.id === m.unit.exercise.id);
        if (ex) ex.questionIds = [...(ex.questionIds ?? []), m.key]; else mistakeUnits.push({ ...m.unit, questionIds: [m.key] });
      } else mistakeUnits.push(m.unit);
    }
    return (
      <div className="page">
        <PageTitle title={t.session.summary}>{t.session.summary}</PageTitle>
        <section className="card summary">
          <p className="summary__score num">{t.session.score(correct, outcomes.length)}</p>
          {mistakes.length ? (
            <>
              <h2>{t.session.mistakes}</h2>
              <ul className="mistakes">{mistakes.map((m, i) => <li key={i}>{m.prompt}</li>)}</ul>
            </>
          ) : <p>{t.session.noMistakes}</p>}
          <div className="row">
            {mistakes.length > 0 && <button type="button" className="btn btn--primary" onClick={() => setRetryRun(mistakeUnits)}>{t.session.retryMistakes}</button>}
            <Link className="btn" to={backTo}>{t.common.back}</Link>
          </div>
        </section>
      </div>
    );
  }

  const { unit, retry } = current;
  const ex = unit.exercise;
  const pct = Math.round((100 * Math.min(answeredItems, total)) / Math.max(1, total));
  return (
    <div className="page session">
      <div className="session__head">
        <PageTitle title={title}>{title}</PageTitle>
        <div className="session__progress">
          <span className="num">{t.session.progress(Math.min(answeredItems + (shownChecked || retry ? 0 : 1), total), total)}</span>
          <div className="bar__track" role="progressbar" aria-label="Postęp sesji" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><div className="bar__fill" style={{ width: `${pct}%` }} /></div>
          <Link to={backTo} className="btn btn--ghost btn--small">{t.session.quit}</Link>
        </div>
      </div>
      {ex.type === "reading" ? (
        <ReadingCard
          key={`${idx}-${ex.id}`} exercise={ex} questionIds={unit.questionIds} moduleId={unit.moduleId}
          onQuestionChecked={(qid, r) => onChecked(unit, qid, r, plain(ex.questions.find((q) => q.id === qid)?.prompt ?? "").slice(0, 140), !!retry)}
          onDone={next}
          onAdvance={() => setShownChecked(false)}
        />
      ) : (
        <ExerciseCard
          key={`${idx}-${ex.id}`} exercise={ex as Exclude<Exercise, { type: "reading" }>} moduleId={unit.moduleId}
          onChecked={(r) => onChecked(unit, ex.id, r, plain(ex.prompt).slice(0, 140), !!retry)}
          onNext={next}
          note={requeuedNote ? <p className="note">{t.session.requeued}</p> : undefined}
        />
      )}
    </div>
  );
}

export function ModuleSessionPage() {
  const { id = "" } = useParams();
  const [sp] = useSearchParams();
  const sub = sp.get("podtemat") ?? undefined;
  const { progress } = useStore();
  const mod = content.moduleById[id];
  const [units] = useState(() => composePractice(content.pool.filter((p) => p.moduleId === id), progress.items, { subtopic: sub, size: progress.settings.sessionSize }));
  const title = mod ? (sub ? `${mod.title}: ${subtopicTitle(id, sub)}` : mod.title) : t.session.title;
  return <SessionRunner units={units} title={title} backTo={`/modul/${id}?tab=cwiczenia`} />;
}

export function ReviewSessionPage() {
  const { progress } = useStore();
  const [units] = useState(() => composeReview(content.reviewPool, progress.items, today()));
  return <SessionRunner units={units} title={t.review.title} backTo="/powtorki" />;
}

export function MistakesSessionPage() {
  const { progress } = useStore();
  const [units] = useState(() => composeMistakes(content.reviewPool, progress.items));
  return <SessionRunner units={units} title={t.review.practiceMistakes} backTo="/powtorki" />;
}

export function MixedSessionPage() {
  const { progress } = useStore();
  const [units] = useState(() => composeMixed(content.pool, progress.items, progress.settings.sessionSize + 2));
  return <SessionRunner units={units} title={t.dashboard.mixed} backTo="/" />;
}

export function LekturaQuizPage() {
  const { id = "" } = useParams();
  const { progress } = useStore();
  const [units] = useState(() => composePractice(content.pool, progress.items, { lektura: id, size: progress.settings.sessionSize }));
  return <SessionRunner units={units} title={`${t.lektury.quiz}: ${lekturaTitle(id)}`} backTo={`/lektury/${id}`} />;
}

export function MotifQuizPage() {
  const { subtopic = "" } = useParams();
  const [sp] = useSearchParams();
  const motif = sp.get("motyw") as keyof typeof MOTIFS | null;
  const { progress } = useStore();
  const [units] = useState(() => composePractice(content.pool.filter((p) => p.moduleId === "lektury-motywy"), progress.items, { subtopic, size: progress.settings.sessionSize }));
  return <SessionRunner units={units} title={`${t.lektury.motifQuiz}${motif && MOTIFS[motif] ? `: ${MOTIFS[motif]}` : ""}`} backTo="/lektury?tab=motywy" />;
}

/** Single exercise by id (#/cwiczenie/:id) — handy for checking content; progress is recorded. */
export function SingleExercisePage() {
  const { id = "" } = useParams();
  const found = content.pool.find((p) => p.exercise.id === id);
  if (!found) return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle><Link to="/">{t.common.goHome}</Link></div>;
  const back = `/modul/${found.moduleId}?tab=cwiczenia`;
  return <SessionRunner units={[found]} title={content.moduleById[found.moduleId]?.title ?? t.session.title} backTo={back} key={id} />;
}
