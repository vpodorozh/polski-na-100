import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { content } from "../content/index";
import type { EssayForm, EssayScores, EssayTopic, LekturaId, MotifId } from "../content/schema";
import { ESSAY_SCORE_MAX, MOTIF_IDS } from "../content/schema";
import { CRITERIA, ESSAY_RULES } from "../content/criteria";
import { FORMS, MOTIFS, ROLES, ROLE_GROUP, STORY_ELEMENTS, lekturaTitle, LEKTURY } from "../content/labels";
import { useStore } from "../store/store";
import type { EssayDraft } from "../engine/progress";
import { countWords, countParagraphs, wordBand } from "../engine/words";
import { formatShortPL, now } from "../engine/dates";
import { RichBlock, RichText, renderInline } from "../ui/RichText";
import { PageTitle, Tabs, TabPanel, Empty, Collapsible, DifficultyDots } from "../ui/bits";
import { SelfAssessment, assessmentTotal } from "./SelfAssessment";
import { t } from "../i18n/pl";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- plan data

export interface ArgPlan {
  kind: "arg";
  thesis: string;
  args: { argument: string; lektura: string; example: string; conclusion: string }[];
  ending: string;
  appeal: string;
}
export interface StoryPlan {
  kind: "story";
  lektura: string;
  hero: string;
  place: string;
  time: string;
  events: string[];
  elements: string[];
}
export type EssayPlan = ArgPlan | StoryPlan;

export function emptyPlan(form: EssayForm): EssayPlan {
  if (form === "opowiadanie") return { kind: "story", lektura: "", hero: "", place: "", time: "", events: ["", "", ""], elements: [] };
  const arg = () => ({ argument: "", lektura: "", example: "", conclusion: "" });
  return { kind: "arg", thesis: "", args: [arg(), arg()], ending: "", appeal: "" };
}

/** Planner warnings (PLAN.md §3.5). */
export function planWarnings(topic: EssayTopic, plan: ArgPlan): string[] {
  const w: string[] = [];
  const filled = plan.args.filter((a) => a.argument.trim() || a.example.trim());
  if (filled.length < 2) w.push(t.essay.warnFew);
  const books = plan.args.map((a) => a.lektura).filter(Boolean);
  if (topic.needsSecondWork) {
    const distinct = new Set(books);
    if (books.length >= 2 && distinct.size === 1) w.push(t.essay.warnSame);
    else if (distinct.size < 2) w.push(t.essay.warnSecond);
  }
  if (topic.lekturaRule === "wskazana" && topic.requiredLektura && !books.includes(topic.requiredLektura)) {
    w.push(t.essay.warnRequired(lekturaTitle(topic.requiredLektura)));
  }
  return w;
}

export function allTopics(): EssayTopic[] {
  return content.essay?.topics ?? [];
}
function findTopic(id: string): EssayTopic | undefined {
  return allTopics().find((x) => x.id === id) ?? content.exams.flatMap((e) => e.essayTopics).find((x) => x.id === id);
}

// ---------------------------------------------------------------- home

export function EssayHome() {
  const [sp, setSp] = useSearchParams();
  const tabs = [
    { id: "poradnik", label: t.essay.tabs.poradnik }, { id: "tematy", label: t.essay.tabs.tematy },
    { id: "wzory", label: t.essay.tabs.wzory }, { id: "prace", label: t.essay.tabs.prace },
  ];
  const tab = tabs.some((x) => x.id === sp.get("tab")) ? sp.get("tab")! : "poradnik";
  const setTab = (id: string) => setSp({ tab: id }, { replace: true });
  return (
    <div className="page">
      <PageTitle title={t.essay.title}>{t.essay.title}</PageTitle>
      <Tabs tabs={tabs} active={tab} onChange={setTab} label={t.essay.title} />
      {!content.essay && tab !== "prace" && <Empty>{t.essay.noEssay}</Empty>}
      {tab === "poradnik" && <TabPanel id="poradnik"><Guides /></TabPanel>}
      {tab === "tematy" && <TabPanel id="tematy"><Topics /></TabPanel>}
      {tab === "wzory" && <TabPanel id="wzory"><Models /></TabPanel>}
      {tab === "prace" && <TabPanel id="prace"><Drafts /></TabPanel>}
    </div>
  );
}

function Guides() {
  const e = content.essay;
  return (
    <>
      {(["wszystkie", "rozprawka", "przemowienie", "opowiadanie"] as const).map((f) => {
        const gs = e?.guides.filter((g) => g.form === f) ?? [];
        if (!gs.length) return null;
        return (
          <section key={f}>
            <h2>{f === "wszystkie" ? "Wszystkie formy" : FORMS[f]}</h2>
            {gs.map((g) => (
              <article key={g.id} className="card">
                <h3>{g.title}</h3>
                <RichBlock text={g.body} />
                {g.pitfalls && g.pitfalls.length > 0 && <aside className="pitfalls"><h4>Uwaga, pułapka!</h4><ul>{g.pitfalls.map((p, i) => <li key={i}>{renderInline(p)}</li>)}</ul></aside>}
              </article>
            ))}
          </section>
        );
      })}
      <section className="card">
        <h2>{t.essay.criteria}</h2>
        <ol className="criteria">{CRITERIA.map((c) => <li key={c.key}><strong>{c.title}</strong> <span className="num">(0–{c.max})</span><br />{c.summary}</li>)}</ol>
        <h3>{t.essay.rules}</h3>
        <ul>{ESSAY_RULES.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </section>
      {e && e.phraseBank.length > 0 && (
        <section>
          <h2>{t.essay.phrases}</h2>
          <div className="phrase-grid">
            {e.phraseBank.map((g) => (
              <div key={g.id} className="card card--tight">
                <h3>{g.title} <span className="muted small">({g.form === "wszystkie" ? "wszystkie formy" : FORMS[g.form]})</span></h3>
                <ul>{g.phrases.map((p, i) => <li key={i}>{p}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Topics() {
  const [sp, setSp] = useSearchParams();
  const form = sp.get("forma") ?? "";
  const motif = sp.get("motyw") ?? "";
  const diff = sp.get("trudnosc") ?? "";
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); n.set("tab", "tematy"); setSp(n, { replace: true }); };
  const list = allTopics().filter((x) => (!form || x.form === form) && (!motif || x.motifs.includes(motif as MotifId)) && (!diff || String(x.difficulty) === diff));
  return (
    <>
      <div className="filters">
        <label>{t.essay.filters.form}{" "}<select value={form} onChange={(e) => set("forma", e.target.value)}><option value="">{t.essay.filters.all}</option>{Object.entries(FORMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>{t.essay.filters.motif}{" "}<select value={motif} onChange={(e) => set("motyw", e.target.value)}><option value="">{t.essay.filters.all}</option>{MOTIF_IDS.map((m) => <option key={m} value={m}>{MOTIFS[m]}</option>)}</select></label>
        <label>{t.essay.filters.difficulty}{" "}<select value={diff} onChange={(e) => set("trudnosc", e.target.value)}><option value="">{t.essay.filters.all}</option>{[1, 2, 3].map((d) => <option key={d} value={d}>{t.common.difficulty[d]}</option>)}</select></label>
      </div>
      {list.length === 0 ? <Empty>{t.common.empty}</Empty> : (
        <ul className="topic-list">
          {list.map((x) => (
            <li key={x.id} className="card card--tight">
              <p className="muted small">{FORMS[x.form]} · <DifficultyDots d={x.difficulty} /> {x.source && <span className="badge">{t.essay.cke}</span>}</p>
              <Link to={`/wypracowanie/temat/${x.id}`} className="topic-link"><RichText text={x.prompt} inline /></Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Models() {
  const ms = content.essay?.modelEssays ?? [];
  if (!ms.length) return <Empty>{t.common.empty}</Empty>;
  return (
    <ul className="topic-list">
      {ms.map((m) => {
        const topic = findTopic(m.topicId);
        return (
          <li key={m.id} className="card card--tight">
            <p className="muted small">{FORMS[m.form]} · <span className={`badge badge--${m.level}`}>{t.essay.level[m.level]}</span></p>
            <Link to={`/wypracowanie/wzor/${m.id}`}>{topic ? <RichText text={topic.prompt} inline /> : m.id}</Link>
          </li>
        );
      })}
    </ul>
  );
}

function Drafts() {
  const { progress, update } = useStore();
  const ds = [...progress.essays].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
  if (!ds.length) return <Empty>{t.essay.noDrafts}</Empty>;
  return (
    <ul className="topic-list">
      {ds.map((d) => {
        const topic = findTopic(d.topicId);
        const total = topic && d.scores ? assessmentTotal(topic, d.text, d.scores).total : undefined;
        return (
          <li key={d.id} className="card card--tight">
            <p className="muted small">{topic ? FORMS[topic.form] : ""} · {t.common.words(countWords(d.text))} · {t.essay.updated(formatShortPL(d.updatedAt.slice(0, 10)))}{total !== undefined ? ` · ${total}/20 pkt` : ""}</p>
            <p>{topic ? <RichText text={topic.prompt} inline /> : d.topicId}</p>
            <div className="row">
              <Link className="btn btn--small" to={`/wypracowanie/praca/${d.id}`}>{t.essay.open}</Link>
              <button type="button" className="btn btn--small btn--ghost" onClick={() => { if (window.confirm(t.essay.confirmDelete)) update((p) => ({ ...p, essays: p.essays.filter((x) => x.id !== d.id) })); }}>{t.essay.delete}</button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- topic

export function TopicPage() {
  const { id = "" } = useParams();
  const topic = findTopic(id);
  const { update } = useStore();
  const nav = useNavigate();
  if (!topic) return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle></div>;
  const start = () => {
    const draft: EssayDraft = { id: `praca-${now().getTime()}`, topicId: topic.id, plan: emptyPlan(topic.form), text: "", updatedAt: now().toISOString() };
    update((p) => ({ ...p, essays: [...p.essays, draft] }));
    nav(`/wypracowanie/praca/${draft.id}`);
  };
  return (
    <div className="page">
      <p className="crumbs"><Link to="/wypracowanie?tab=tematy">{t.essay.tabs.tematy}</Link></p>
      <PageTitle title={`${t.essay.topic}: ${FORMS[topic.form]}`}>{t.essay.topic}: {FORMS[topic.form]}</PageTitle>
      <TopicBox topic={topic} />
      <section className="card">
        <h2>{t.essay.suggested}</h2>
        <ul>{topic.suggestedLektury.map((s, i) => <li key={i}><strong>{lekturaTitle(s.lektura)}</strong> – {renderInline(s.why)}</li>)}</ul>
        <h2>{t.essay.hints}</h2>
        <ul>{topic.planHints.map((h, i) => <li key={i}>{renderInline(h)}</li>)}</ul>
      </section>
      <button type="button" className="btn btn--primary" onClick={start}>{t.essay.start}</button>
    </div>
  );
}

export function TopicBox({ topic }: { topic: EssayTopic }) {
  return (
    <section className="card topic-box">
      <RichText text={topic.prompt} />
      <p className="muted">{t.essay.wordsNote}</p>
      {topic.source && <p className="small"><span className="badge">{t.essay.cke}</span> {topic.source}</p>}
      <h2 className="h-small">{t.essay.requirements}</h2>
      <ul>{topic.requirements.map((r, i) => <li key={i}>{renderInline(r)}</li>)}</ul>
    </section>
  );
}

// ---------------------------------------------------------------- draft: plan / write / assess

export function DraftPage() {
  const { id = "" } = useParams();
  const { progress, update } = useStore();
  const [sp, setSp] = useSearchParams();
  const draft = progress.essays.find((d) => d.id === id);
  const topic = draft ? findTopic(draft.topicId) : undefined;
  if (!draft || !topic) return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle><Link to="/wypracowanie?tab=prace">{t.essay.drafts}</Link></div>;
  const step = ["plan", "pisanie", "samoocena"].includes(sp.get("krok") ?? "") ? sp.get("krok")! : "plan";
  const save = (patch: Partial<EssayDraft>) => update((p) => ({
    ...p, essays: p.essays.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: now().toISOString() } : d)),
  }));
  const plan = (draft.plan as EssayPlan | null) ?? emptyPlan(topic.form);
  return (
    <div className="page">
      <p className="crumbs"><Link to="/wypracowanie?tab=prace">{t.essay.drafts}</Link></p>
      <PageTitle title={FORMS[topic.form]}>{t.essay.topic}: {FORMS[topic.form]}</PageTitle>
      <Collapsible summary={t.essay.topic} open={step === "plan"}><TopicBox topic={topic} /></Collapsible>
      <Tabs label="Etapy" active={step} onChange={(k) => setSp({ krok: k }, { replace: true })}
        tabs={[{ id: "plan", label: t.essay.steps.plan }, { id: "pisanie", label: t.essay.steps.write }, { id: "samoocena", label: t.essay.steps.assess }]} />
      {step === "plan" && <TabPanel id="plan"><PlanBuilder topic={topic} plan={plan} onChange={(pl) => save({ plan: pl })} /></TabPanel>}
      {step === "pisanie" && <TabPanel id="pisanie"><Editor text={draft.text} onChange={(text) => save({ text })} plan={plan} /></TabPanel>}
      {step === "samoocena" && (
        <TabPanel id="samoocena">
          <SelfAssessment topic={topic} text={draft.text} value={draft.scores ?? {}} onChange={(a) => save({ scores: a })} />
        </TabPanel>
      )}
    </div>
  );
}

const BOOKS = Object.keys(LEKTURY) as LekturaId[];

function LekturaSelect({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="field">{label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {BOOKS.map((b) => <option key={b} value={b}>{lekturaTitle(b)}</option>)}
        <option value="inne">inny utwór literacki</option>
      </select>
    </label>
  );
}

export function PlanBuilder({ topic, plan, onChange }: { topic: EssayTopic; plan: EssayPlan; onChange: (p: EssayPlan) => void }) {
  if (plan.kind === "story") return <StoryPlanner topic={topic} plan={plan} onChange={onChange} />;
  const p = plan;
  const setArg = (i: number, patch: Partial<ArgPlan["args"][number]>) => onChange({ ...p, args: p.args.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const suggestions = Object.values(content.profiles).flatMap(({ profile }) =>
    profile.motifs.filter((m) => topic.motifs.includes(m.motif)).map((m) => ({ lektura: profile.id as string, argument: m.argument, example: m.example })));
  for (const s of topic.suggestedLektury) if (!suggestions.some((x) => x.lektura === s.lektura)) suggestions.push({ lektura: s.lektura, argument: "", example: s.why });
  const use = (s: { lektura: string; argument: string; example: string }) => {
    const i = p.args.findIndex((a) => !a.argument.trim() && !a.example.trim());
    if (i < 0) { onChange({ ...p, args: [...p.args, { argument: s.argument, lektura: s.lektura, example: s.example, conclusion: "" }] }); return; }
    setArg(i, { argument: s.argument, lektura: s.lektura, example: s.example });
  };
  const warnings = planWarnings(topic, p);
  return (
    <div className="planner">
      <label className="field field--block">{t.essay.thesis}<textarea rows={2} value={p.thesis} onChange={(e) => onChange({ ...p, thesis: e.target.value })} /></label>
      {p.args.map((a, i) => (
        <fieldset key={i} className="card card--tight">
          <legend>{t.essay.argument(i + 1)}</legend>
          <label className="field field--block">{t.essay.argText}<textarea rows={2} value={a.argument} onChange={(e) => setArg(i, { argument: e.target.value })} /></label>
          <LekturaSelect label={t.essay.lektura} value={a.lektura} onChange={(v) => setArg(i, { lektura: v })} />
          <label className="field field--block">{t.essay.example}<textarea rows={3} value={a.example} onChange={(e) => setArg(i, { example: e.target.value })} /></label>
          <label className="field field--block">{t.essay.conclusion}<textarea rows={2} value={a.conclusion} onChange={(e) => setArg(i, { conclusion: e.target.value })} /></label>
          {p.args.length > 2 && <button type="button" className="btn btn--ghost btn--small" onClick={() => onChange({ ...p, args: p.args.filter((_, j) => j !== i) })}>{t.essay.removeArg}</button>}
        </fieldset>
      ))}
      {p.args.length < 3 && <button type="button" className="btn btn--small" onClick={() => onChange({ ...p, args: [...p.args, { argument: "", lektura: "", example: "", conclusion: "" }] })}>{t.essay.addArg}</button>}
      <label className="field field--block">{t.essay.ending}<textarea rows={2} value={p.ending} onChange={(e) => onChange({ ...p, ending: e.target.value })} /></label>
      {topic.form === "przemowienie" && <label className="field field--block">{t.essay.appeal}<textarea rows={2} value={p.appeal} onChange={(e) => onChange({ ...p, appeal: e.target.value })} /></label>}
      {warnings.length > 0 && <ul className="warnings" role="status">{warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>}
      {suggestions.length > 0 && (
        <section className="suggestions">
          <h2 className="h-small">{t.essay.suggestions}</h2>
          <ul>
            {suggestions.map((s, i) => (
              <li key={i} className="card card--tight">
                <p><strong>{lekturaTitle(s.lektura)}</strong>{s.argument && <> – {renderInline(s.argument)}</>}</p>
                <p className="small">{renderInline(s.example)}</p>
                <button type="button" className="btn btn--small" onClick={() => use(s)}>{t.essay.use}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function StoryPlanner({ topic, plan: p, onChange }: { topic: EssayTopic; plan: StoryPlan; onChange: (p: EssayPlan) => void }) {
  const prof = p.lektura ? content.profiles[p.lektura]?.profile : undefined;
  const toggle = (el: string) => onChange({ ...p, elements: p.elements.includes(el) ? p.elements.filter((x) => x !== el) : [...p.elements, el] });
  return (
    <div className="planner">
      <LekturaSelect label={t.essay.lektura} value={p.lektura} onChange={(v) => onChange({ ...p, lektura: v })} />
      {topic.suggestedLektury.length > 0 && <p className="small muted">{t.essay.suggested}: {topic.suggestedLektury.map((s) => lekturaTitle(s.lektura)).join(", ")}</p>}
      <label className="field field--block">{t.essay.hero}<input type="text" value={p.hero} onChange={(e) => onChange({ ...p, hero: e.target.value })} /></label>
      {prof && (
        <Collapsible summary={t.essay.heroTraits} open>
          <dl className="heroes">{prof.bohaterowie.map((b) => (
            <div key={b.name}><dt><button type="button" className="link-btn" onClick={() => onChange({ ...p, hero: b.name })}>{b.name}</button></dt><dd>{renderInline(b.description)}</dd></div>
          ))}</dl>
        </Collapsible>
      )}
      <div className="row-wrap">
        <label className="field">{t.essay.place}<input type="text" value={p.place} onChange={(e) => onChange({ ...p, place: e.target.value })} /></label>
        <label className="field">{t.essay.time}<input type="text" value={p.time} onChange={(e) => onChange({ ...p, time: e.target.value })} /></label>
      </div>
      <fieldset className="card card--tight">
        <legend>{t.essay.events}</legend>
        <ol>{p.events.map((ev, i) => (
          <li key={i}><input type="text" aria-label={`Zdarzenie ${i + 1}`} value={ev} onChange={(e) => onChange({ ...p, events: p.events.map((x, j) => (j === i ? e.target.value : x)) })} /></li>
        ))}</ol>
        <button type="button" className="btn btn--small" onClick={() => onChange({ ...p, events: [...p.events, ""] })}>{t.essay.addEvent}</button>
      </fieldset>
      <fieldset className="card card--tight">
        <legend>{t.essay.elements}</legend>
        <div className="chips">
          {STORY_ELEMENTS.map((el) => (
            <label key={el} className={`chip${p.elements.includes(el) ? " is-selected" : ""}`}>
              <input type="checkbox" checked={p.elements.includes(el)} onChange={() => toggle(el)} /><span>{el}</span>
            </label>
          ))}
        </div>
        <p className={`num ${p.elements.length >= 6 ? "ok" : "warn"}`} role="status">{t.essay.elementsCount(p.elements.length)}</p>
      </fieldset>
      {topic.planHints.length > 0 && <Collapsible summary={t.essay.hints}><ul>{topic.planHints.map((h, i) => <li key={i}>{renderInline(h)}</li>)}</ul></Collapsible>}
    </div>
  );
}

function PlanAside({ plan }: { plan: EssayPlan }) {
  if (plan.kind === "story") {
    return (
      <div className="plan-aside">
        <p><strong>{t.essay.hero}:</strong> {plan.hero || "—"} {plan.lektura && `(${lekturaTitle(plan.lektura)})`}</p>
        <ol>{plan.events.filter(Boolean).map((e, i) => <li key={i}>{e}</li>)}</ol>
        <p className="small">{plan.elements.join(", ")}</p>
      </div>
    );
  }
  return (
    <div className="plan-aside">
      <p><strong>{t.essay.thesis}:</strong> {plan.thesis || "—"}</p>
      <ol>{plan.args.map((a, i) => <li key={i}>{a.argument || "…"} {a.lektura && <em>({lekturaTitle(a.lektura)})</em>}</li>)}</ol>
    </div>
  );
}

export function WordCounter({ text }: { text: string }) {
  const n = countWords(text);
  const band = wordBand(n);
  return (
    <p className={`wc wc--${band}`} aria-live="polite">
      <span className="num">{t.essay.wordCount(n)}</span> · <span className="num">{t.essay.paragraphs(countParagraphs(text))}</span> · {band === "short" ? t.essay.bandShort : band === "almost" ? t.essay.bandAlmost : t.essay.bandOk}
      <span className="wc__track" aria-hidden="true"><span className="wc__fill" style={{ width: `${Math.min(100, (n / 250) * 100)}%` }} /><span className="wc__m wc__m--180" /><span className="wc__m wc__m--200" /></span>
    </p>
  );
}

function Editor({ text, onChange, plan }: { text: string; onChange: (s: string) => void; plan: EssayPlan }) {
  const [local, setLocal] = useState(text);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(0);
  useEffect(() => {
    const h = window.setTimeout(() => { if (local !== text) onChange(local); }, 400);
    return () => window.clearTimeout(h);
  }, [local, text, onChange]);
  // flush unsaved keystrokes when the editor unmounts (tab switch, navigation within the 400 ms debounce)
  const pending = useRef({ local, text, onChange });
  pending.current = { local, text, onChange };
  useEffect(() => () => {
    const p = pending.current;
    if (p.local !== p.text) p.onChange(p.local);
  }, []);
  useEffect(() => {
    if (!running) return;
    startRef.current = Date.now() - elapsed * 1000;
    const h = window.setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000);
    return () => window.clearInterval(h);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = 3600 - elapsed;
  const mm = (s: number) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, "0")}`;
  return (
    <div className="editor-grid">
      <div className="editor">
        <div className="row-wrap editor__bar">
          <span className={`timer num${left < 0 ? " warn" : ""}`} aria-label={t.essay.timer}>{left < 0 ? "-" : ""}{mm(left)}</span>
          <button type="button" className="btn btn--small" onClick={() => setRunning(!running)}>{running ? t.essay.timerStop : t.essay.timerStart}</button>
          <button type="button" className="btn btn--small btn--ghost" onClick={() => { setRunning(false); setElapsed(0); }}>{t.essay.timerReset}</button>
        </div>
        <label htmlFor="essay-text" className="sr-only">{t.essay.editor}</label>
        <textarea id="essay-text" className="essay-text" value={local} onChange={(e) => setLocal(e.target.value)} rows={18} spellCheck={false} lang="pl" />
        <WordCounter text={local} />
        <p className="muted small">{t.essay.saved}</p>
      </div>
      <aside className="card card--tight editor__plan" aria-label={t.essay.planAside}>
        <h2 className="h-small">{t.essay.planAside}</h2>
        <PlanAside plan={plan} />
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------- model essay

export function ModelEssayPage() {
  const { id = "" } = useParams();
  const m = content.essay?.modelEssays.find((x) => x.id === id);
  const [rating, setRating] = useState(false);
  const [mine, setMine] = useState<Partial<EssayScores>>({});
  const [compare, setCompare] = useState(false);
  if (!m) return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle></div>;
  const topic = findTopic(m.topicId);
  const hideNotes = m.level === "przecietne" && !compare;
  const sum = (s: Partial<EssayScores>) => Object.values(s).reduce((a, b) => a + (b ?? 0), 0);
  return (
    <div className="page">
      <p className="crumbs"><Link to="/wypracowanie?tab=wzory">{t.essay.models}</Link></p>
      <PageTitle title={t.essay.models}>{cap(FORMS[m.form])} – {m.level === "wzorcowe" ? "wypracowanie wzorcowe" : "wypracowanie do oceny"}</PageTitle>
      {topic && <TopicBox topic={topic} />}
      <ol className="essay-paras">
        {m.paragraphs.map((p, i) => (
          <li key={i} className="essay-para">
            <div className="essay-para__text">
              {!hideNotes && <p className="roles">{p.roles.map((r) => <span key={r} className={`role role--${ROLE_GROUP[r] ?? "a"}`}>{ROLES[r] ?? r}</span>)}</p>}
              <RichText text={p.text} />
            </div>
            {p.note && !hideNotes && <aside className="essay-para__note">{renderInline(p.note)}</aside>}
          </li>
        ))}
      </ol>
      <p className="muted">{t.common.words(m.paragraphs.reduce((s, p) => s + countWords(p.text), 0))}</p>
      {m.level === "przecietne" && !compare && (
        <section className="card">
          <h2>{t.essay.rateIt}</h2>
          <p>{t.essay.rateIntro}</p>
          {!rating ? <button type="button" className="btn btn--primary" onClick={() => setRating(true)}>{t.essay.rateIt}</button> : (
            <>
              {CRITERIA.map((c) => (
                <label key={c.key} className="field">{c.no}. {c.title} (0–{c.max})
                  <select value={mine[c.key] ?? ""} onChange={(e) => setMine({ ...mine, [c.key]: Number(e.target.value) })}>
                    <option value="">—</option>
                    {Array.from({ length: ESSAY_SCORE_MAX[c.key] + 1 }, (_, i) => <option key={i} value={i}>{i}</option>)}
                  </select>
                </label>
              ))}
              <button type="button" className="btn btn--primary" onClick={() => setCompare(true)}>{t.essay.compare}</button>
            </>
          )}
        </section>
      )}
      {(m.level === "wzorcowe" || compare) && (
        <section className="card">
          <div className="table-wrap">
            <table className="scores">
              <thead><tr><th scope="col">Kryterium</th>{compare && <th scope="col">{t.essay.yourScore}</th>}<th scope="col">{t.essay.refScore}</th></tr></thead>
              <tbody>
                {CRITERIA.map((c) => (
                  <tr key={c.key} className={compare && mine[c.key] !== undefined && mine[c.key] !== m.scores[c.key] ? "is-diff" : ""}>
                    <th scope="row">{c.no}. {c.title}</th>{compare && <td className="num">{mine[c.key] ?? "—"}</td>}<td className="num">{m.scores[c.key]}/{c.max}</td>
                  </tr>
                ))}
                <tr><th scope="row">{t.essay.total}</th>{compare && <td className="num">{sum(mine)}</td>}<td className="num">{sum(m.scores)}/20</td></tr>
              </tbody>
            </table>
          </div>
          <h2>{t.essay.commentary}</h2>
          <RichBlock text={m.commentary} />
        </section>
      )}
    </div>
  );
}
