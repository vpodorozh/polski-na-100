import { useEffect, useState } from "react";
import { HashRouter, NavLink, Route, Routes, useLocation, Link } from "react-router-dom";
import { StoreProvider, useStore, useThemeEffect } from "./store/store";
import { Dashboard } from "./features/Dashboard";
import { ModulePage } from "./features/ModulePage";
import { ModuleSessionPage, ReviewSessionPage, MistakesSessionPage, MixedSessionPage, LekturaQuizPage, MotifQuizPage, SingleExercisePage } from "./features/Session";
import { ReviewPage } from "./features/ReviewPage";
import { LekturyPage, LekturaPage } from "./features/Lektury";
import { EssayHome, TopicPage, DraftPage, ModelEssayPage } from "./features/Essay";
import { ExamList, ExamStart, ExamRun, ExamResult } from "./features/Exam";
import { PlanPage } from "./features/PlanPage";
import { SettingsPage, AboutPage } from "./features/Settings";
import { PageTitle } from "./ui/bits";
import { t } from "./i18n/pl";

const NAV = [
  { to: "/", label: t.nav.dashboard, end: true },
  { to: "/powtorki", label: t.nav.review },
  { to: "/lektury", label: t.nav.lektury },
  { to: "/wypracowanie", label: t.nav.essay },
  { to: "/egzamin", label: t.nav.exam },
  { to: "/plan", label: t.nav.plan },
  { to: "/ustawienia", label: t.nav.settings },
];

function Header() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); document.querySelector<HTMLButtonElement>(".menu-btn")?.focus(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <header className="header">
      <a href="#main" className="skip" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>{t.app.skip}</a>
      <div className="header__inner">
        <Link to="/" className="brand"><span className="brand__mark" aria-hidden="true">Pl</span> {t.app.name}</Link>
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}>{t.nav.menu}</button>
        <nav id="main-nav" className={`nav${open ? " is-open" : ""}`} aria-label={t.nav.main}>
          <ul>{NAV.map((n) => <li key={n.to}><NavLink to={n.to} end={n.end}>{n.label}</NavLink></li>)}</ul>
        </nav>
      </div>
    </header>
  );
}

function Notice() {
  const { notice, dismissNotice } = useStore();
  if (notice !== "corrupted") return null;
  return (
    <div className="notice" role="alert">
      <p>{t.notice.corrupted}</p>
      <button type="button" className="btn btn--small" onClick={dismissNotice}>{t.notice.dismiss}</button>
    </div>
  );
}

function NotFound() {
  return <div className="page"><PageTitle title={t.common.notFound}>{t.common.notFound}</PageTitle><Link to="/">{t.common.goHome}</Link></div>;
}

function Shell() {
  const { progress } = useStore();
  useThemeEffect(progress.settings.theme);
  return (
    <>
      <Header />
      <main id="main" tabIndex={-1} className="main">
        <Notice />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/modul/:id" element={<ModulePage />} />
          <Route path="/modul/:id/sesja" element={<ModuleSessionPage />} />
          <Route path="/cwiczenie/:id" element={<SingleExercisePage />} />
          <Route path="/powtorki" element={<ReviewPage />} />
          <Route path="/powtorki/sesja" element={<ReviewSessionPage />} />
          <Route path="/powtorki/bledy" element={<MistakesSessionPage />} />
          <Route path="/trening" element={<MixedSessionPage />} />
          <Route path="/lektury" element={<LekturyPage />} />
          <Route path="/lektury/motyw/:subtopic/quiz" element={<MotifQuizPage />} />
          <Route path="/lektury/:id" element={<LekturaPage />} />
          <Route path="/lektury/:id/quiz" element={<LekturaQuizPage />} />
          <Route path="/wypracowanie" element={<EssayHome />} />
          <Route path="/wypracowanie/temat/:id" element={<TopicPage />} />
          <Route path="/wypracowanie/praca/:id" element={<DraftPage />} />
          <Route path="/wypracowanie/wzor/:id" element={<ModelEssayPage />} />
          <Route path="/egzamin" element={<ExamList />} />
          <Route path="/egzamin/wynik/:n" element={<ExamResult />} />
          <Route path="/egzamin/:id" element={<ExamStart />} />
          <Route path="/egzamin/:id/arkusz" element={<ExamRun />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/ustawienia" element={<SettingsPage />} />
          <Route path="/o-egzaminie" element={<AboutPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="footer"><p>{t.app.tagline} · <Link to="/o-egzaminie">{t.nav.about}</Link></p></footer>
    </>
  );
}

export function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </StoreProvider>
  );
}
