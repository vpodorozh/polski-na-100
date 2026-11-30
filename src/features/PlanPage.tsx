import { Link } from "react-router-dom";
import { useStore } from "../store/store";
import { today, formatShortPL } from "../engine/dates";
import { clampSessionSize, SESSION_SIZES } from "../engine/progress";
import { PageTitle } from "../ui/bits";
import { planFor, itemLabel, itemLink, isTicked, autoTicked } from "./planUtil";
import { t } from "../i18n/pl";

export function PlanPage() {
  const { progress, update } = useStore();
  const weeks = planFor(progress);
  const d = today();
  const toggle = (id: string) => update((p) => ({ ...p, planTicks: p.planTicks.includes(id) ? p.planTicks.filter((x) => x !== id) : [...p.planTicks, id] }));
  return (
    <div className="page">
      <PageTitle title={t.plan.title}>{t.plan.title}</PageTitle>
      <section className="card row-wrap">
        <label className="field">{t.plan.goal}{" "}
          <select value={progress.settings.sessionSize}
            onChange={(e) => update((p) => ({ ...p, settings: { ...p.settings, sessionSize: clampSessionSize(e.target.value) } }))}>
            {SESSION_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <p className="muted">{t.plan.goalDesc(progress.settings.sessionSize)}</p>
        <div>
          <button type="button" className="btn" onClick={() => update((p) => ({ ...p, planRebuiltOn: d }))}>{t.plan.recalc}</button>
          <p className="muted small">{t.plan.recalcDesc}</p>
        </div>
      </section>
      <ol className="weeks">
        {weeks.map((w) => {
          const current = w.start <= d && d <= w.end;
          return (
            <li key={w.start} className={`card week week--p${w.phase}${current ? " is-current" : ""}`} aria-current={current ? "date" : undefined}>
              <h2 className="week__title">
                {t.plan.week(w.index)} <span className="muted">· {formatShortPL(w.start)} – {formatShortPL(w.end)} · {t.plan.phase[w.phase]}</span>
                {w.light && <span className="badge">{t.plan.light}</span>}
                {current && <span className="badge">{t.plan.current}</span>}
              </h2>
              <ul className="week__items">
                {w.items.map((it) => {
                  const auto = autoTicked(it, w, progress);
                  const done = isTicked(it, w, progress);
                  const href = itemLink(it);
                  return (
                    <li key={it.id} className={done ? "is-done" : ""}>
                      <label className="check">
                        <input type="checkbox" checked={done} disabled={auto} onChange={() => toggle(it.id)} aria-label={`${itemLabel(it)} – ${t.plan.tick}`} />
                        <span>{href ? <Link to={href}>{itemLabel(it)}</Link> : itemLabel(it)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
