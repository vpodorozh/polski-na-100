import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../store/store";
import { emptyProgress, exportProgress, importProgress, clampSessionSize, SESSION_SIZES, type Theme } from "../engine/progress";
import { today, isValidISO } from "../engine/dates";
import { PageTitle } from "../ui/bits";
import { t } from "../i18n/pl";
import { CRITERIA, ESSAY_RULES } from "../content/criteria";

export function SettingsPage() {
  const { progress, update, replace } = useStore();
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const doExport = () => {
    const blob = new Blob([exportProgress(progress)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `polski-na-100-postepy-${today()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const doImport = async (f: File) => {
    const r = importProgress(await f.text(), today());
    if (r.ok) { replace(r.progress); setMsg(t.settings.imported); } else setMsg(r.error);
  };
  return (
    <div className="page">
      <PageTitle title={t.settings.title}>{t.settings.title}</PageTitle>
      <section className="card form">
        <fieldset>
          <legend>{t.settings.theme}</legend>
          {(["auto", "light", "dark"] as Theme[]).map((th) => (
            <label key={th} className="check"><input type="radio" name="theme" checked={progress.settings.theme === th}
              onChange={() => update((p) => ({ ...p, settings: { ...p.settings, theme: th } }))} /> {t.settings.themes[th]}</label>
          ))}
        </fieldset>
        <label className="field">{t.settings.sessionSize}
          <select value={progress.settings.sessionSize}
            onChange={(e) => update((p) => ({ ...p, settings: { ...p.settings, sessionSize: clampSessionSize(e.target.value) } }))}>
            {SESSION_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <p className="muted small">{t.settings.sessionSizeDesc}</p>
        <label className="field">{t.settings.startDate}
          <input type="date" value={progress.startedOn} onChange={(e) => { const v = e.target.value; if (isValidISO(v)) update((p) => ({ ...p, startedOn: v, planRebuiltOn: undefined })); }} />
        </label>
      </section>
      <section className="card form">
        <h2>{t.settings.backup}</h2>
        <div className="row-wrap">
          <button type="button" className="btn" onClick={doExport}>{t.settings.export}</button>
          <button type="button" className="btn" onClick={() => file.current?.click()}>{t.settings.import}</button>
          <input ref={file} type="file" accept="application/json,.json" hidden data-testid="import-file"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ""; }} />
        </div>
        <p role="status" aria-live="polite" className="status">{msg}</p>
        <button type="button" className="btn btn--danger" onClick={() => {
          if (window.confirm(t.settings.confirmReset)) { replace(emptyProgress(today())); setMsg(t.settings.resetDone); }
        }}>{t.settings.reset}</button>
      </section>
      <p><Link to="/o-egzaminie">{t.settings.about}</Link></p>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="page prose">
      <PageTitle title={t.nav.about}>{t.nav.about}</PageTitle>
      <section>
        <h2>Termin i czas</h2>
        <p>Egzamin z języka polskiego: <strong>poniedziałek, 10 maja 2027 r., godz. 9:00</strong>. Czas pracy: <strong>150 minut</strong>. Nie wolno korzystać ze słowników. Termin dodatkowy: 9 czerwca 2027 r., wyniki: 6 lipca 2027 r.</p>
      </section>
      <section>
        <h2>Struktura arkusza – 45 punktów</h2>
        <ul>
          <li><strong>Część I (25 pkt)</strong> – około 17–20 zadań do dwóch tekstów (literackiego i nieliterackiego, razem do 1000 wyrazów), także zadania z tekstami ikonicznymi, ogłoszenie albo zaproszenie (0–3 pkt). Około połowy punktów za zadania otwarte.</li>
          <li><strong>Część II (20 pkt)</strong> – wypracowanie: opowiadanie twórcze albo rozprawka / przemówienie, co najmniej 200 wyrazów, z odwołaniem do lektury obowiązkowej.</li>
        </ul>
      </section>
      <section>
        <h2>Kryteria oceny wypracowania</h2>
        <ol>{CRITERIA.map((c) => <li key={c.key}><strong>{c.title}</strong> (0–{c.max}) – {c.summary}</li>)}</ol>
        <h3>Pułapki za 0 punktów</h3>
        <ul>{ESSAY_RULES.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </section>
      <section>
        <h2>Ortografia</h2>
        <p>W latach 2026–2030 egzaminatorzy akceptują zarówno dotychczasowe, jak i nowe zasady pisowni (obowiązujące od 1 stycznia 2026 r.).</p>
      </section>
    </div>
  );
}
