import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { content } from "../content/index";
import type { ExamFile, ExamTask, OpenAnswer, SubExercise } from "../content/schema";
import { EXAM_AREAS, LEKTURY, statusLabel, FORMS } from "../content/labels";
import { useStore } from "../store/store";
import type { ExamAttempt, ProgressV1 } from "../engine/progress";
import { sendToReview } from "../engine/progress";
import { grade, isAnswered, type AnyAnswer } from "../engine/grade";
import { scoreExam } from "../engine/examScore";
import { countWords } from "../engine/words";
import { now, today, formatDatePL, toISO } from "../engine/dates";
import { ExerciseBody } from "../exercises/ExerciseBody";
import { AnswerSummary, Verdict } from "../exercises/ExerciseCard";
import type { OpenValue } from "../exercises/OpenAnswer";
import { PageTitle, PassageView, StimulusView, Empty, Collapsible } from "../ui/bits";
import { RichBlock, RichText, renderInline } from "../ui/RichText";
import { SelfAssessment, assessmentTotal } from "./SelfAssessment";
import { WordCounter } from "./Essay";
import { t } from "../i18n/pl";

const DURATION_MS = 150 * 60 * 1000;

function examMax(e: ExamFile) { return e.tasks.reduce((s, x) => s + x.points, 0) + 20; }
function attemptTotal(a: ExamAttempt) { return (a.pointsPart1 ?? 0) + (a.pointsPart2 ?? 0); }

export function ExamList() {
  const { progress } = useStore();
  return (
    <div className="page">
      <PageTitle title={t.exam.title}>{t.exam.title}</PageTitle>
      {content.exams.length === 0 && <Empty>{t.exam.noTasks}</Empty>}
      <ul className="exam-list">
        {content.exams.map((e) => {
          const attempts = progress.exams.filter((a) => a.examId === e.id);
          const open = attempts.find((a) => !a.finishedAt);
          return (
            <li key={e.id} className="card">
              <h2><Link to={`/egzamin/${e.id}`}>{e.title}</Link></h2>
              <p className="muted">{e.description} · {t.exam.tasks(e.tasks.length)}</p>
              <p className="small">{open ? t.exam.inProgress : attempts.length ? `${t.exam.finished}: ${attempts.filter((a) => a.finishedAt).map((a) => `${attemptTotal(a)}/${examMax(e)}`).join(", ")}` : t.exam.notTaken}</p>
            </li>
          );
        })}
      </ul>
      <History progress={progress} />
    </div>
  );
}

function History({ progress }: { progress: ProgressV1 }) {
  const items = progress.exams.map((a, i) => ({ a, i })).filter(({ a }) => a.finishedAt);
  return (
    <section>
      <h2>{t.exam.history}</h2>
      {items.length === 0 ? <p className="muted">{t.exam.noHistory}</p> : (
        <ul className="history">
          {items.map(({ a, i }) => {
            const e = content.examById[a.examId];
            const graded = a.pointsPart1 !== undefined;
            return (
              <li key={i}>
                <Link to={`/egzamin/wynik/${i}`}>{e?.title ?? a.examId}</Link> · {formatDatePL(toISO(new Date(a.startedAt)))}
                {graded && e ? <> · <span className="num">{attemptTotal(a)}/{examMax(e)} ({Math.round((100 * attemptTotal(a)) / examMax(e))}%)</span></> : <> · {t.exam.gradeOpen.toLowerCase()}</>}
                {!a.timed && <span className="muted"> · {t.exam.untimed}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function ExamStart() {
  const { id = "" } = useParams();
  const exam = content.examById[id];
  const { progress, update } = useStore();
  const nav = useNavigate();
  if (!exam) return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle><Link to="/egzamin">{t.exam.title}</Link></div>;
  const open = progress.exams.some((a) => a.examId === id && !a.finishedAt);
  const start = () => {
    if (!open) update((p) => ({ ...p, exams: [...p.exams, { examId: id, startedAt: now().toISOString(), timed: true, answers: {}, selfGrades: {}, current: 0 }] }));
    nav(`/egzamin/${id}/arkusz`);
  };
  return (
    <div className="page prose">
      <p className="crumbs"><Link to="/egzamin">{t.exam.title}</Link></p>
      <PageTitle title={exam.title}>{exam.title}</PageTitle>
      <p className="lead">{exam.description}</p>
      <section className="card instruction">
        <h2>{t.exam.instruction}</h2>
        <ol>
          <li>Arkusz zawiera {t.exam.tasks(exam.tasks.length)} w części I i wypracowanie w części II. Za całość możesz uzyskać {examMax(exam)} punktów.</li>
          <li>Na rozwiązanie masz 150 minut. Czas liczy się od chwili rozpoczęcia – także po zamknięciu strony.</li>
          <li>Czytaj uważnie teksty i polecenia. Odpowiedzi zapisują się automatycznie po każdej zmianie.</li>
          <li>Do zakończenia egzaminu nie zobaczysz, czy odpowiedzi są poprawne.</li>
          <li>Wypracowanie: wybierz jeden z dwóch tematów; praca powinna liczyć co najmniej 200 wyrazów.</li>
          <li>Zadania otwarte i wypracowanie ocenisz sama na podstawie odpowiedzi wzorcowych i kryteriów CKE.</li>
        </ol>
      </section>
      <Collapsible summary={t.exam.setBooks}>
        <ul className="setbooks">
          {Object.entries(LEKTURY).filter(([, l]) => l.status !== "kontekst").map(([id, l]) => <li key={id}>{l.author}, <em>{l.title}</em> <span className="muted small">({statusLabel(id, l.status)})</span></li>)}
        </ul>
      </Collapsible>
      <p><button type="button" className="btn btn--primary btn--big" onClick={start}>{open ? t.exam.resume : t.exam.start}</button></p>
    </div>
  );
}

function useNow(active: boolean) {
  const [n, setN] = useState(() => now().getTime());
  useEffect(() => {
    if (!active) return;
    const h = window.setInterval(() => setN(now().getTime()), 1000);
    return () => window.clearInterval(h);
  }, [active]);
  return n;
}

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function ExamRun() {
  const { id = "" } = useParams();
  const exam = content.examById[id];
  const { progress, update } = useStore();
  const nav = useNavigate();
  const idx = progress.exams.findIndex((a) => a.examId === id && !a.finishedAt);
  const attempt = idx >= 0 ? progress.exams[idx] : undefined;
  const nowMs = useNow(!!attempt?.timed);
  const deadline = attempt ? new Date(attempt.startedAt).getTime() + DURATION_MS : 0;
  const remaining = deadline - nowMs;

  const patch = (fn: (a: ExamAttempt) => ExamAttempt) => update((p) => ({ ...p, exams: p.exams.map((a, i) => (i === idx ? fn(a) : a)) }));
  const finish = () => {
    patch((a) => ({ ...a, finishedAt: now().toISOString() }));
    nav(`/egzamin/wynik/${idx}`);
  };
  useEffect(() => {
    if (attempt?.timed && remaining <= 0) {
      window.alert(t.exam.timeUp);
      finish();
    }
  }, [attempt?.timed, remaining <= 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!exam) return <Navigate to="/egzamin" replace />;
  // no open attempt (e.g. just finished — the router transition to the result page is pending)
  if (!attempt) return <div className="page"><Link to={`/egzamin/${id}`}>{exam.title}</Link></div>;
  const steps = exam.tasks.length + 1;
  const cur = Math.min(attempt.current ?? 0, steps - 1);
  const go = (i: number) => { patch((a) => ({ ...a, current: i })); window.scrollTo({ top: 0 }); };
  const task = exam.tasks[cur];
  const passage = task?.passageId ? exam.passages.find((p) => p.id === task.passageId) : undefined;
  const setAnswer = (exId: string, v: AnyAnswer) => patch((a) => ({ ...a, answers: { ...a.answers, [exId]: v } }));
  const answered = (tk: ExamTask) => isAnswered(tk.exercise, attempt.answers[tk.exercise.id] as AnyAnswer) && attempt.answers[tk.exercise.id] !== undefined;

  return (
    <div className="page exam-run">
      <div className="exam-bar">
        <h1 className="exam-bar__title">{exam.title}</h1>
        <p className={`exam-bar__timer num${attempt.timed && remaining < 10 * 60000 ? " warn" : ""}`} role="timer" aria-label={t.exam.timeLeft}>
          {attempt.timed ? fmt(remaining) : t.exam.untimed}
        </p>
        <div className="row">
          {attempt.timed && <button type="button" className="btn btn--small btn--ghost" onClick={() => { if (window.confirm(t.exam.confirmPause)) patch((a) => ({ ...a, timed: false })); }}>{t.exam.pause}</button>}
          <button type="button" className="btn btn--small btn--primary" onClick={() => { if (window.confirm(t.exam.confirmSubmit)) finish(); }}>{t.exam.submit}</button>
        </div>
      </div>
      <nav className="exam-nav" aria-label={t.exam.nav}>
        <ol>
          {exam.tasks.map((tk, i) => (
            <li key={tk.exercise.id}>
              <button type="button" className={`exam-nav__btn${i === cur ? " is-current" : ""}${answered(tk) ? " is-answered" : ""}`} aria-current={i === cur ? "step" : undefined}
                onClick={() => go(i)} aria-label={`${t.exam.task(tk.number)}${answered(tk) ? `, ${t.exam.answered}` : ""}`}>{tk.number}</button>
            </li>
          ))}
          <li><button type="button" className={`exam-nav__btn exam-nav__btn--essay${cur === steps - 1 ? " is-current" : ""}${attempt.essay?.text ? " is-answered" : ""}`} onClick={() => go(steps - 1)}>II</button></li>
        </ol>
      </nav>
      {task ? (
        <div className={passage ? "exam-grid" : ""}>
          {passage && (
            <section className="exam-passage" aria-label={t.exam.passage(exam.passages.indexOf(passage) + 1)}>
              <Collapsible summary={`${t.exam.passage(exam.passages.indexOf(passage) + 1)}: ${passage.title}`} open><PassageView passage={passage} /></Collapsible>
            </section>
          )}
          <article className="card exercise" aria-labelledby={`task-${task.number}`}>
            <h2 id={`task-${task.number}`} className="task-head">{t.exam.task(task.number)} <span className="muted small num">(0–{task.points} pkt)</span></h2>
            {task.exercise.stimulus && <StimulusView s={task.exercise.stimulus} />}
            <div className="exercise__prompt"><RichText text={task.exercise.prompt} /></div>
            <ExerciseBody key={task.exercise.id} ex={task.exercise} exam value={attempt.answers[task.exercise.id] as AnyAnswer} onChange={(v) => setAnswer(task.exercise.id, v)} />
          </article>
        </div>
      ) : (
        <EssayPart exam={exam} attempt={attempt} onChange={(essay) => patch((a) => ({ ...a, essay }))} />
      )}
      <div className="row exam-pager">
        <button type="button" className="btn" disabled={cur === 0} onClick={() => go(cur - 1)}>← {t.exam.prev}</button>
        <button type="button" className="btn" disabled={cur === steps - 1} onClick={() => go(cur + 1)}>{t.exam.next} →</button>
      </div>
    </div>
  );
}

function EssayPart({ exam, attempt, onChange }: { exam: ExamFile; attempt: ExamAttempt; onChange: (e: ExamAttempt["essay"]) => void }) {
  const essay = attempt.essay ?? { topicId: "", text: "" };
  return (
    <section className="card">
      <h2>{t.exam.part2}</h2>
      <fieldset className="topics">
        <legend>{t.exam.chooseTopic}</legend>
        {exam.essayTopics.map((tp, i) => (
          <label key={tp.id} className={`choice${essay.topicId === tp.id ? " is-selected" : ""}`}>
            <input type="radio" name="exam-topic" checked={essay.topicId === tp.id} onChange={() => onChange({ ...essay, topicId: tp.id })} />
            <span className="choice__letter" aria-hidden="true">{i + 1}</span>
            <span className="choice__text"><strong>{FORMS[tp.form]}.</strong> <RichText text={tp.prompt} inline /> <span className="muted">{t.essay.wordsNote}</span></span>
          </label>
        ))}
      </fieldset>
      <label htmlFor="exam-essay" className="sr-only">{t.essay.editor}</label>
      <textarea id="exam-essay" className="essay-text" rows={18} lang="pl" spellCheck={false} value={essay.text} onChange={(e) => onChange({ ...essay, text: e.target.value })} />
      <WordCounter text={essay.text} />
    </section>
  );
}

// ---------------------------------------------------------------- result

export function ExamResult() {
  const { n = "" } = useParams();
  const index = Number(n);
  const { progress, update } = useStore();
  const attempt = progress.exams[index];
  const exam = attempt ? content.examById[attempt.examId] : undefined;
  const [sent, setSent] = useState(false);
  const result = useMemo(() => {
    if (!attempt || !exam) return undefined;
    const topic = exam.essayTopics.find((x) => x.id === attempt.essay?.topicId);
    const essayPoints = topic && attempt.essay ? assessmentTotal(topic, attempt.essay.text, attempt.essay.scores ?? {}).total : 0;
    return scoreExam(exam, { answers: attempt.answers, selfGrades: attempt.selfGrades, essayPoints });
  }, [attempt, exam]);
  if (!attempt || !exam || !result) return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle><Link to="/egzamin">{t.exam.title}</Link></div>;
  if (!attempt.finishedAt) return <div className="page"><PageTitle title={exam.title}>{exam.title}</PageTitle><Link to={`/egzamin/${exam.id}/arkusz`}>{t.exam.resume}</Link></div>;
  const patch = (fn: (a: ExamAttempt) => ExamAttempt) => update((p) => ({ ...p, exams: p.exams.map((a, i) => (i === index ? fn(a) : a)) }));
  const graded = attempt.pointsPart1 !== undefined;
  const openTasks = exam.tasks.filter((x) => x.exercise.type === "open_answer");
  const topic = exam.essayTopics.find((x) => x.id === attempt.essay?.topicId);

  if (!graded) {
    return (
      <div className="page">
        <PageTitle title={t.exam.gradeOpen}>{exam.title}: {t.exam.gradeOpen.toLowerCase()}</PageTitle>
        {openTasks.map((tk) => {
          const ex = tk.exercise as OpenAnswer;
          const v = (attempt.answers[ex.id] as OpenValue | undefined) ?? { text: "", ticked: [] };
          const toggle = (i: number) => {
            const ticked = v.ticked.includes(i) ? v.ticked.filter((x) => x !== i) : [...v.ticked, i].sort();
            const pts = ex.rubric.reduce((s, r, j) => s + (ticked.includes(j) ? r.points : 0), 0);
            patch((a) => ({ ...a, answers: { ...a.answers, [ex.id]: { ...v, ticked } }, selfGrades: { ...a.selfGrades, [ex.id]: Math.min(tk.points, pts) } }));
          };
          return (
            <section key={ex.id} className="card">
              <h2>{t.exam.task(tk.number)} <span className="muted small">(0–{tk.points} pkt)</span></h2>
              <RichText text={ex.prompt} />
              <h3 className="h-small">{t.ex.yourAnswer}</h3>
              <p className="your-answer">{v.text || "—"}</p>
              <h3 className="h-small">{t.ex.model}</h3>
              <RichBlock text={ex.modelAnswer} />
              <fieldset className="rubric">
                <legend>{t.ex.rubric}</legend>
                {ex.rubric.map((r, i) => (
                  <label key={i} className="rubric__line"><input type="checkbox" checked={v.ticked.includes(i)} onChange={() => toggle(i)} /> <span>{renderInline(r.text)} ({t.common.points(r.points)})</span></label>
                ))}
              </fieldset>
            </section>
          );
        })}
        <section className="card">
          <h2>{t.exam.gradeEssay}</h2>
          {topic && attempt.essay ? (
            <>
              <RichText text={topic.prompt} />
              <Collapsible summary={t.essay.editor}><p className="your-answer">{attempt.essay.text}</p></Collapsible>
              <p className="muted">{t.common.words(countWords(attempt.essay.text))}</p>
              <SelfAssessment topic={topic} text={attempt.essay.text} value={attempt.essay.scores ?? {}}
                onChange={(s) => patch((a) => ({ ...a, essay: { ...a.essay!, scores: s } }))} />
            </>
          ) : <p className="muted">Nie wybrałaś tematu wypracowania – część II: 0 pkt.</p>}
        </section>
        <button type="button" className="btn btn--primary btn--big" onClick={() => patch((a) => ({ ...a, pointsPart1: result.part1, pointsPart2: result.part2 }))}>{t.exam.showResult}</button>
      </div>
    );
  }

  const rawMinutes = Math.round((new Date(attempt.finishedAt).getTime() - new Date(attempt.startedAt).getTime()) / 60000);
  // a timed attempt auto-submitted after a reload/long absence still used at most 150 minutes
  const minutes = attempt.timed ? Math.min(150, rawMinutes) : rawMinutes;
  return (
    <div className="page">
      <p className="crumbs"><Link to="/egzamin">{t.exam.title}</Link></p>
      <PageTitle title={t.exam.result}>{exam.title}: {t.exam.result.toLowerCase()}</PageTitle>
      <section className="card result">
        <p className="result__big num">{t.exam.outOf(result.total, result.max)} · {result.percent}%</p>
        <div className="result__parts">
          <p>{t.exam.part1}: <span className="num">{result.part1}/{result.part1Max}</span></p>
          <p>{t.exam.part2}: <span className="num">{result.part2}/20</span></p>
        </div>
        <p className="muted">{t.exam.national} · {t.exam.timeUsed(minutes)}{!attempt.timed ? ` · ${t.exam.untimed}` : ""}</p>
        <div className="compare-bar" aria-hidden="true"><span className="compare-bar__you" style={{ width: `${result.percent}%` }} /><span className="compare-bar__mean" style={{ left: "65%" }} /></div>
      </section>
      <section className="card">
        <h2>{t.exam.byArea}</h2>
        <ul className="areas-list">
          {Object.entries(result.byArea).map(([k, v]) => <li key={k}>{EXAM_AREAS[k] ?? k}: <span className="num">{v.points}/{v.max}</span></li>)}
          <li>{t.exam.part2}: <span className="num">{result.part2}/20</span></li>
        </ul>
        {result.wrongExerciseIds.length > 0 && (
          sent ? <p role="status">{t.exam.sent}</p>
            : <button type="button" className="btn" onClick={() => { update((p) => sendToReview(p, result.wrongExerciseIds, today())); setSent(true); }}>{t.exam.sendWrong}</button>
        )}
      </section>
      <section>
        <h2>{t.exam.review}</h2>
        {exam.tasks.map((tk) => {
          const s = result.tasks.find((x) => x.exerciseId === tk.exercise.id)!;
          const ex = tk.exercise as SubExercise;
          const ans = attempt.answers[ex.id] as AnyAnswer;
          const g = ex.type === "open_answer" ? undefined : grade(ex, ans);
          return (
            <Collapsible key={ex.id} summary={<span>{t.exam.task(tk.number)}: <span className="num">{s.points}/{s.maxPoints}</span>{s.selfGraded ? ` (${t.exam.selfGraded})` : ""}</span>}>
              <div className="card card--tight">
                <RichText text={ex.prompt} />
                {g ? (
                  <>
                    <ExerciseBody ex={ex} value={ans} onChange={() => undefined} result={g} exam />
                    <Verdict r={g} />
                    {!g.correct && <div className="feedback__answer"><h2 className="h-small">{t.ex.correctAnswer}</h2><AnswerSummary ex={ex} /></div>}
                  </>
                ) : <RichBlock text={(ex as OpenAnswer).modelAnswer} />}
                <RichText text={ex.explanation} />
              </div>
            </Collapsible>
          );
        })}
      </section>
    </div>
  );
}
