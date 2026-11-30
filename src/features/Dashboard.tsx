import { Link } from "react-router-dom";
import { useStore } from "../store/store";
import { content, subtopicTitle } from "../content/index";
import { AREAS } from "../content/labels";
import type { Area } from "../content/schema";
import { dueKeys, moduleProgress, weakestSubtopics } from "../engine/session";
import { daysToExam, streak } from "../engine/progress";
import { today } from "../engine/dates";
import { Bar, PageTitle, Empty } from "../ui/bits";
import { currentWeek } from "../plan/generatePlan";
import { planFor, itemLabel, itemLink, isTicked } from "./planUtil";
import { t } from "../i18n/pl";

export function Dashboard() {
  const { progress } = useStore();
  const d = today();
  const due = dueKeys(content.reviewPool, progress.items, d).length;
  const weeks = planFor(progress);
  const week = currentWeek(weeks, d) ?? (weeks.length && d < weeks[0].start ? weeks[0] : undefined);
  const weak = weakestSubtopics(content.pool, progress.items, 3);
  const exams = progress.exams.filter((e) => e.finishedAt && e.pointsPart1 !== undefined);
  const lastExam = exams[exams.length - 1];
  const pctOf = (e: typeof lastExam) => Math.round((100 * ((e.pointsPart1 ?? 0) + (e.pointsPart2 ?? 0))) / ((content.examById[e.examId]?.tasks.reduce((s, x) => s + x.points, 0) ?? 25) + 20));
  const areas: Record<string, { total: number; seen: number; mastered: number }> = {};
  for (const m of content.modules) {
    const mp = moduleProgress(content.pool.filter((p) => p.moduleId === m.id), progress.items);
    const a = (areas[m.area] ??= { total: 0, seen: 0, mastered: 0 });
    a.total += mp.total; a.seen += mp.seen; a.mastered += mp.mastered;
  }
  const s = streak(progress.studyDays, d);
  // the one obvious next step when there are no reviews: the first unfinished module of this week's plan
  const nextModule = week?.items.find((it) => it.kind === "module" && content.moduleById[it.moduleId!] && !isTicked(it, week, progress));
  return (
    <div className="page dashboard">
      <PageTitle title={t.nav.dashboard}>{t.dashboard.countdown(daysToExam(d))}</PageTitle>
      <p className="lead">{t.dashboard.examDate}</p>
      <p className="streak">{t.dashboard.streak(s)}</p>

      <section className="grid-2">
        <div className="card">
          <h2>{t.dashboard.today}</h2>
          <p className="big num">{due ? t.dashboard.reviewsDue(due) : t.dashboard.noReviews}</p>
          {due > 0 && <Link className="btn btn--primary" to="/powtorki/sesja">{t.dashboard.reviewNow}</Link>}
          {nextModule && (
            <p><Link className={`btn${due > 0 ? "" : " btn--primary"}`} to={`/modul/${nextModule.moduleId}/sesja`}>
              {t.dashboard.startSession(content.moduleById[nextModule.moduleId!].title)}
            </Link></p>
          )}
          {week && (
            <ul className="todo">
              {week.items.filter((it) => it.kind !== "review").map((it) => {
                const href = itemLink(it);
                const done = isTicked(it, week, progress);
                return <li key={it.id} className={done ? "is-done" : ""}><span aria-hidden="true">{done ? "✓" : "○"}</span> {href ? <Link to={href}>{itemLabel(it)}</Link> : itemLabel(it)}</li>;
              })}
            </ul>
          )}
        </div>
        <div className="card">
          <h2>{t.dashboard.mixed}</h2>
          <p>{t.dashboard.mixedDesc(progress.settings.sessionSize + 2)}</p>
          <Link className="btn btn--primary" to="/trening">{t.dashboard.mixed}</Link>
          <h2 className="mt">{t.dashboard.readiness}</h2>
          {lastExam ? (
            <>
              <p><span className="big num">{pctOf(lastExam)}%</span> – {t.dashboard.lastExam.toLowerCase()} ({content.examById[lastExam.examId]?.title ?? lastExam.examId})</p>
              {exams.length > 1 && <p className="muted num">Trend: {exams.map(pctOf).join("% → ")}%</p>}
            </>
          ) : <p className="muted">{t.dashboard.noExam}</p>}
        </div>
      </section>

      <section className="card">
        <h2>{t.dashboard.weakest}</h2>
        {weak.length ? (
          <ul className="weak">
            {weak.map((w) => (
              <li key={w.key}>
                <span>{subtopicTitle(w.moduleId, w.subtopic)} <span className="muted">({content.moduleById[w.moduleId]?.title}) – {Math.round(w.accuracy * 100)}%</span></span>
                <Link className="btn btn--small" to={`/modul/${w.moduleId}/sesja?podtemat=${w.subtopic}`}>{t.dashboard.practice}</Link>
              </li>
            ))}
          </ul>
        ) : <p className="muted">{t.dashboard.noWeak}</p>}
      </section>

      {Object.keys(areas).length > 0 && (
        <section className="card">
          <h2>{t.dashboard.areas}</h2>
          <div className="areas">
            {(Object.keys(AREAS) as Area[]).filter((a) => areas[a]).map((a) => (
              <div key={a} className="area">
                <h3>{AREAS[a]}</h3>
                <Bar label={t.dashboard.done} value={areas[a].seen} max={areas[a].total} />
                <Bar label={t.dashboard.mastered} value={areas[a].mastered} max={areas[a].total} tone="b" />
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>{t.dashboard.modules}</h2>
        {content.modules.length === 0 && <Empty>{t.dashboard.noModules}</Empty>}
        <ul className="modules">
          {content.modules.map((m) => {
            const mp = moduleProgress(content.pool.filter((p) => p.moduleId === m.id), progress.items);
            return (
              <li key={m.id} className="card module-card">
                <h3><Link to={`/modul/${m.id}`}>{m.title}</Link></h3>
                <p className="muted">{m.description}</p>
                <Bar label={t.dashboard.done} value={mp.seen} max={mp.total} />
                <Bar label={t.dashboard.mastered} value={mp.mastered} max={mp.total} tone="b" />
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
