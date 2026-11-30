import { Link, useParams, useSearchParams } from "react-router-dom";
import { content } from "../content/index";
import { LEKTURY, MOTIFS, MOTIF_QUIZ_SUBTOPIC, statusLabel, lekturaTitle } from "../content/labels";
import type { MotifId } from "../content/schema";
import { MOTIF_IDS } from "../content/schema";
import { useStore } from "../store/store";
import { progressKeys } from "../engine/grade";
import { renderInline } from "../ui/RichText";
import { PageTitle, Tabs, TabPanel, Empty, Bar } from "../ui/bits";
import { ProfileView } from "./Profile";
import { t } from "../i18n/pl";

function bookProgress(id: string, items: Record<string, unknown>) {
  const exs = content.pool.filter((p) => p.exercise.lektury?.includes(id as never) || p.exercise.subtopic === id);
  const keys = exs.flatMap((p) => progressKeys(p.exercise));
  return { total: keys.length, seen: keys.filter((k) => items[k]).length };
}

export function LekturyPage() {
  const [sp, setSp] = useSearchParams();
  const { progress } = useStore();
  const tab = sp.get("tab") === "motywy" ? "motywy" : "lista";
  const motif = (sp.get("motyw") ?? "") as MotifId | "";
  const shown = Object.entries(LEKTURY).filter(([id, info]) => info.status !== "kontekst" || content.profiles[id]);
  const args = motif ? Object.values(content.profiles).flatMap(({ profile }) => profile.motifs.filter((m) => m.motif === motif).map((m) => ({ ...m, book: profile.id }))) : [];
  const quizSub = motif ? MOTIF_QUIZ_SUBTOPIC[motif] : undefined;
  const hasMotifModule = !!content.moduleById["lektury-motywy"];
  return (
    <div className="page">
      <PageTitle title={t.lektury.title}>{t.lektury.title}</PageTitle>
      <Tabs label={t.lektury.title} tabs={[{ id: "lista", label: t.lektury.grid }, { id: "motywy", label: t.lektury.motifs }]} active={tab}
        onChange={(x) => setSp({ tab: x }, { replace: true })} />
      {tab === "lista" ? (
        <TabPanel id="lista">
          <ul className="book-grid">
            {shown.map(([id, info]) => {
              const bp = bookProgress(id, progress.items);
              return (
                <li key={id} className="card book">
                  <span className={`badge badge--${info.status}`}>{statusLabel(id, info.status)}</span>
                  <h2 className="book__title"><Link to={`/lektury/${id}`}>{info.title}</Link></h2>
                  <p className="muted">{info.author}</p>
                  {bp.total > 0 && <Bar label={t.lektury.progress(bp.seen, bp.total)} value={bp.seen} max={bp.total} />}
                  {bp.total > 0 && <Link className="btn btn--small" to={`/lektury/${id}/quiz`}>{t.lektury.quiz}</Link>}
                </li>
              );
            })}
          </ul>
        </TabPanel>
      ) : (
        <TabPanel id="motywy">
          <label className="field">{t.lektury.pickMotif}{" "}
            <select value={motif} onChange={(e) => setSp({ tab: "motywy", motyw: e.target.value }, { replace: true })}>
              <option value="">—</option>
              {MOTIF_IDS.map((m) => <option key={m} value={m}>{MOTIFS[m]}</option>)}
            </select>
          </label>
          {motif && (
            <>
              {args.length === 0 ? <Empty>{t.lektury.noArgs}</Empty> : (
                <ul className="motif-args">
                  {args.map((a, i) => (
                    <li key={i} className="card card--tight">
                      <h3>{lekturaTitle(a.book)}</h3>
                      <p><strong>{t.lektury.argument}:</strong> {renderInline(a.argument)}</p>
                      <p><strong>{t.lektury.example}:</strong> {renderInline(a.example)}</p>
                    </li>
                  ))}
                </ul>
              )}
              {quizSub && hasMotifModule && <Link className="btn btn--primary" to={`/lektury/motyw/${quizSub}/quiz?motyw=${motif}`}>{t.lektury.motifQuiz}</Link>}
            </>
          )}
        </TabPanel>
      )}
    </div>
  );
}

export function LekturaPage() {
  const { id = "" } = useParams();
  const entry = content.profiles[id];
  const title = lekturaTitle(id);
  return (
    <div className="page">
      <p className="crumbs"><Link to="/lektury">{t.lektury.title}</Link></p>
      <PageTitle title={title}>{title}</PageTitle>
      {entry ? <ProfileView p={entry.profile} /> : <Empty>{t.lektury.noProfile}</Empty>}
      <p><Link className="btn btn--primary" to={`/lektury/${id}/quiz`}>{t.lektury.quiz}</Link></p>
    </div>
  );
}
