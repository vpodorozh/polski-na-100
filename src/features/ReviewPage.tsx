import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../store/store";
import { content } from "../content/index";
import { dueKeys, mistakeKeys } from "../engine/session";
import { today, formatShortPL } from "../engine/dates";
import { TYPES } from "../content/labels";
import { plain } from "../ui/RichText";
import { PageTitle, Empty } from "../ui/bits";
import { t } from "../i18n/pl";

/** Practice link for a progress key: module exercise, or the reading set a question belongs to (exam tasks: none). */
function practiceLink(key: string): string | undefined {
  for (const p of content.pool) {
    if (p.exercise.id === key) return `/cwiczenie/${key}`;
    if (p.exercise.type === "reading" && p.exercise.questions.some((q) => q.id === key)) return `/cwiczenie/${p.exercise.id}`;
  }
  return undefined;
}

export function ReviewPage() {
  const { progress } = useStore();
  const [mod, setMod] = useState("");
  const [type, setType] = useState("");
  const due = dueKeys(content.reviewPool, progress.items, today()).length;
  const allMistakes = mistakeKeys(content.reviewPool, progress.items).length;
  const mistakes = Object.entries(progress.items)
    .filter(([k, v]) => v.box <= 2 && content.exerciseById[k])
    .map(([k, v]) => ({ key: k, p: v, ...content.exerciseById[k] }))
    .filter((m) => (!mod || m.moduleId === mod) && (!type || m.exercise.type === type))
    .sort((a, b) => a.p.box - b.p.box || (a.p.due < b.p.due ? -1 : 1));
  const moduleTitle = (id: string) => content.moduleById[id]?.title ?? content.examById[id]?.title ?? id;
  const modulesWithMistakes = [...new Set(Object.keys(progress.items).map((k) => content.exerciseById[k]?.moduleId).filter(Boolean))] as string[];
  return (
    <div className="page">
      <PageTitle title={t.review.title}>{t.review.title}</PageTitle>
      <section className="card">
        <p className="big num">{t.review.due(due)}</p>
        {due > 0 ? <Link className="btn btn--primary" to="/powtorki/sesja">{t.review.start}</Link> : <p>{t.review.none}</p>}
        <p className="muted small">{t.review.how}</p>
      </section>
      <section>
        <h2>{t.review.mistakes}</h2>
        <p className="muted">{t.review.mistakesDesc}</p>
        {allMistakes > 0 && (
          <div className="row-wrap">
            <Link className="btn btn--primary" to="/powtorki/bledy">{t.review.practiceMistakes}</Link>
            <p className="muted small">{t.review.practiceMistakesDesc(allMistakes)}</p>
          </div>
        )}
        <div className="filters">
          <label>{t.review.filterModule}{" "}
            <select value={mod} onChange={(e) => setMod(e.target.value)}>
              <option value="">{t.review.all}</option>
              {modulesWithMistakes.map((m) => <option key={m} value={m}>{moduleTitle(m)}</option>)}
            </select>
          </label>
          <label>{t.review.filterType}{" "}
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="">{t.review.all}</option>
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        {mistakes.length === 0 ? <Empty>{t.review.noMistakes}</Empty> : (
          <ul className="mistake-list">
            {mistakes.map((m) => (
              <li key={m.key} className="card card--tight">
                <p>{(() => { const href = practiceLink(m.key); const txt = plain(m.exercise.prompt).slice(0, 180); return href ? <Link to={href}>{txt}</Link> : txt; })()}</p>
                <p className="muted small">{moduleTitle(m.moduleId)} · {TYPES[m.exercise.type]} · {t.review.box(m.p.box)} · {t.review.nextDue(formatShortPL(m.p.due))}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
