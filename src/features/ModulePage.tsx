import { Link, useParams, useSearchParams } from "react-router-dom";
import { content } from "../content/index";
import { useStore } from "../store/store";
import { subtopicStats, moduleProgress } from "../engine/session";
import { Bar, PageTitle, Tabs, TabPanel, Empty, Collapsible } from "../ui/bits";
import { RichBlock, renderInline } from "../ui/RichText";
import { ProfileView } from "./Profile";
import { t } from "../i18n/pl";

export function ModulePage() {
  const { id = "" } = useParams();
  const [sp, setSp] = useSearchParams();
  const { progress, update } = useStore();
  const mod = content.moduleById[id];
  if (!mod) {
    return <div className="page"><PageTitle title={t.module.notFound}>{t.module.notFound}</PageTitle><Link to="/">{t.common.goHome}</Link></div>;
  }
  const tabs = [{ id: "sciaga", label: t.module.tabs.sciaga }, { id: "cwiczenia", label: t.module.tabs.cwiczenia }];
  if (mod.lektury && mod.lektury.length) tabs.push({ id: "lektury", label: t.module.tabs.lektury });
  const tab = tabs.some((x) => x.id === sp.get("tab")) ? sp.get("tab")! : "sciaga";
  const pool = content.pool.filter((p) => p.moduleId === id);
  const stats = subtopicStats(pool, progress.items);
  const mp = moduleProgress(pool, progress.items);
  const toggleRead = (cid: string) => update((p) => ({
    ...p, theoryRead: p.theoryRead.includes(cid) ? p.theoryRead.filter((x) => x !== cid) : [...p.theoryRead, cid],
  }));
  return (
    <div className="page">
      <p className="crumbs"><Link to="/">{t.nav.dashboard}</Link></p>
      <PageTitle title={mod.title}>{mod.title}</PageTitle>
      <p className="lead">{mod.description}</p>
      <Tabs tabs={tabs} active={tab} onChange={(x) => setSp({ tab: x }, { replace: true })} label={mod.title} />
      {tab === "sciaga" && (
        <TabPanel id="sciaga">
          {mod.theory.length === 0 && <Empty>{t.common.noContent}</Empty>}
          {mod.subtopics.map((s) => {
            const cards = mod.theory.filter((c) => c.subtopic === s.id);
            if (!cards.length) return null;
            return (
              <section key={s.id} className="subtopic" id={`podtemat-${s.id}`}>
                <h2>{s.title}</h2>
                {cards.map((c) => {
                  const read = progress.theoryRead.includes(c.id);
                  return (
                    <article key={c.id} className={`card theory${read ? " is-read" : ""}`}>
                      <h3>{c.title}</h3>
                      <RichBlock text={c.body} />
                      {c.pitfalls && c.pitfalls.length > 0 && (
                        <aside className="pitfalls" aria-label={t.module.pitfalls}>
                          <h4>{t.module.pitfalls}</h4>
                          <ul>{c.pitfalls.map((p, i) => <li key={i}>{renderInline(p)}</li>)}</ul>
                        </aside>
                      )}
                      <label className="check"><input type="checkbox" checked={read} onChange={() => toggleRead(c.id)} /> {t.module.read}</label>
                    </article>
                  );
                })}
              </section>
            );
          })}
        </TabPanel>
      )}
      {tab === "cwiczenia" && (
        <TabPanel id="cwiczenia">
          <div className="card">
            <Bar label={t.dashboard.done} value={mp.seen} max={mp.total} />
            <Bar label={t.dashboard.mastered} value={mp.mastered} max={mp.total} tone="b" />
            <p><Link className="btn btn--primary" to={`/modul/${id}/sesja`}>{t.module.startAll}</Link></p>
          </div>
          <h2>{t.module.subtopics}</h2>
          <ul className="subtopics">
            {mod.subtopics.map((s) => {
              const st = stats.find((x) => x.subtopic === s.id);
              return (
                <li key={s.id} className="subtopics__row">
                  <div className="subtopics__info">
                    <span className="subtopics__title">{s.title}</span>
                    <span className="muted num">{st ? `${st.seen}/${st.total} · ${t.dashboard.mastered} ${st.mastered}` : t.common.exercises(0)}</span>
                  </div>
                  {st && st.total > 0 && <Link className="btn btn--small" to={`/modul/${id}/sesja?podtemat=${s.id}`}>{t.dashboard.practice}</Link>}
                </li>
              );
            })}
          </ul>
        </TabPanel>
      )}
      {tab === "lektury" && (
        <TabPanel id="lektury">
          {(mod.lektury ?? []).map((p) => (
            <section key={p.id} className="card">
              <h2>{p.title}</h2>
              <Collapsible summary={t.lektury.profile}><ProfileView p={p} headingLevel={3} /></Collapsible>
              <p><Link className="btn btn--small" to={`/lektury/${p.id}/quiz`}>{t.lektury.quiz}</Link> <Link to={`/lektury/${p.id}`}>{t.lektury.profile}</Link></p>
            </section>
          ))}
        </TabPanel>
      )}
    </div>
  );
}
