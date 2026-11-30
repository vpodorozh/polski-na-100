import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Passage, Stimulus } from "../content/schema";
import { RichText, renderInline } from "./RichText";
import { t } from "../i18n/pl";

export function PassageView({ passage, compact }: { passage: Passage; compact?: boolean }) {
  const paras = passage.text.split(/\n{2,}/);
  const verse = passage.kind === "poezja";
  return (
    <article className={`passage passage--${passage.kind}${compact ? " passage--compact" : ""}`} aria-label={passage.title}>
      <header className="passage__head">
        <h3 className="passage__title">{passage.title}</h3>
        {passage.author && <p className="passage__author">{passage.author}</p>}
      </header>
      {passage.numberParagraphs ? (
        <ol className="passage__numbered">
          {paras.map((p, i) => <li key={i}><p>{renderInline(p, {}, `pp${i}`)}</p></li>)}
        </ol>
      ) : (
        <div className={verse ? "passage__verse" : "passage__prose"}>
          {paras.map((p, i) => <p key={i}>{renderInline(p, {}, `pp${i}`)}</p>)}
        </div>
      )}
      {passage.footnotes && passage.footnotes.length > 0 && (
        <aside className="passage__notes" aria-label={t.ex.footnotes}>
          <ol>{passage.footnotes.map((f, i) => <li key={i}>{renderInline(f, {}, `fn${i}`)}</li>)}</ol>
        </aside>
      )}
      {passage.source && <p className="passage__source">{passage.source}</p>}
    </article>
  );
}

export function StimulusView({ s }: { s: Stimulus }) {
  return (
    <figure className={`stimulus stimulus--${s.kind}`}>
      {s.title && <figcaption className="stimulus__title">{s.title}</figcaption>}
      <RichText text={s.text} className={s.kind === "wiersz" ? "rt stimulus__verse" : "rt"} />
      {s.source && <p className="stimulus__source">{s.source}</p>}
    </figure>
  );
}

export function Bar({ value, max, label, tone = "a" }: { value: number; max: number; label: string; tone?: "a" | "b" }) {
  const pct = max ? Math.round((100 * value) / max) : 0;
  return (
    <div className="bar">
      <div className="bar__label"><span>{label}</span><span className="num">{pct}%</span></div>
      <div className={`bar__track bar__track--${tone}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="bar__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export interface TabDef { id: string; label: string }
export function Tabs({ tabs, active, onChange, label }: { tabs: TabDef[]; active: string; onChange: (id: string) => void; label: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idx = tabs.findIndex((x) => x.id === active);
  const onKey = (e: React.KeyboardEvent) => {
    let n = idx;
    if (e.key === "ArrowRight") n = (idx + 1) % tabs.length;
    else if (e.key === "ArrowLeft") n = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = tabs.length - 1;
    else return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[n]?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((tab, i) => (
        <button
          key={tab.id} ref={(el) => { refs.current[i] = el; }} role="tab" id={`tab-${tab.id}`}
          aria-selected={tab.id === active} aria-controls={`panel-${tab.id}`} tabIndex={tab.id === active ? 0 : -1}
          className="tabs__tab" onClick={() => onChange(tab.id)}
        >{tab.label}</button>
      ))}
    </div>
  );
}

export function TabPanel({ id, children }: { id: string; children: ReactNode }) {
  return <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="tabpanel">{children}</div>;
}

/** Sets document.title and moves focus to the page heading on navigation. */
export function PageTitle({ children, title }: { children: ReactNode; title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} · ${t.app.name}`;
    ref.current?.focus({ preventScroll: true });
  }, [title]);
  return <h1 ref={ref} tabIndex={-1} className="page-title">{children}</h1>;
}

export function Collapsible({ summary, children, open: initial = false }: { summary: ReactNode; children: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial);
  const id = useId();
  return (
    <div className="collapsible">
      <button type="button" className="collapsible__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span aria-hidden="true" className="collapsible__chev">{open ? "▾" : "▸"}</span> {summary}
      </button>
      {open && <div id={id} className="collapsible__body">{children}</div>}
    </div>
  );
}

export function DifficultyDots({ d }: { d: number }) {
  return (
    <span className="dots" title={t.common.difficulty[d]} aria-label={`trudność: ${t.common.difficulty[d]}`}>
      {[1, 2, 3].map((i) => <span key={i} className={i <= d ? "dot dot--on" : "dot"} aria-hidden="true" />)}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
