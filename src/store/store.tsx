/** Progress store: React context, debounced save to localStorage, corrupted-storage fallback. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { STORAGE_KEY, parseProgress, type ProgressV1, type LoadNotice, emptyProgress } from "../engine/progress";
import { setClock, today, fromISO, isValidISO } from "../engine/dates";

/** e2e / manual testing: localStorage["polish-exam/today"] = "YYYY-MM-DD" overrides today's date. */
export const TODAY_KEY = "polish-exam/today";

function initClock() {
  try {
    const t = localStorage.getItem(TODAY_KEY);
    if (t && isValidISO(t)) {
      const fixed = fromISO(t);
      setClock(() => {
        const n = new Date();
        const d = new Date(fixed);
        d.setHours(n.getHours(), n.getMinutes(), n.getSeconds(), n.getMilliseconds());
        return d;
      });
    }
  } catch { /* storage blocked */ }
}

function readStorage(): { progress: ProgressV1; notice?: LoadNotice } {
  initClock();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = parseProgress(raw, today());
    // keep the unreadable data aside (it is overwritten by the empty state right after start)
    if (parsed.notice === "corrupted" && raw) {
      try { localStorage.setItem(`${STORAGE_KEY}-uszkodzone`, raw); } catch { /* quota */ }
    }
    return parsed;
  } catch {
    return { progress: emptyProgress(today()) };
  }
}

interface StoreValue {
  progress: ProgressV1;
  update: (fn: (p: ProgressV1) => ProgressV1) => void;
  replace: (p: ProgressV1) => void;
  notice?: LoadNotice;
  dismissNotice: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(readStorage);
  const [progress, setProgress] = useState<ProgressV1>(initial.progress);
  const [notice, setNotice] = useState<LoadNotice>(initial.notice);
  const latest = useRef(progress);
  const timer = useRef<number | undefined>(undefined);
  const skipFirst = useRef(true);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(latest.current)); } catch { /* quota / blocked */ }
  }, []);

  useEffect(() => {
    latest.current = progress;
    if (skipFirst.current && !initial.notice) { skipFirst.current = false; return; }
    skipFirst.current = false;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 250);
  }, [progress, flush, initial.notice]);

  useEffect(() => {
    const onHide = () => { if (timer.current !== undefined) flush(); };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [flush]);

  const update = useCallback((fn: (p: ProgressV1) => ProgressV1) => setProgress((p) => fn(p)), []);
  const replace = useCallback((p: ProgressV1) => { setProgress(p); latest.current = p; flush(); }, [flush]);
  const value = useMemo(() => ({ progress, update, replace, notice, dismissNotice: () => setNotice(undefined) }), [progress, update, replace, notice]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("StoreProvider missing");
  return v;
}

/** Applies the theme setting to <html data-theme>. */
export function useThemeEffect(theme: ProgressV1["settings"]["theme"]) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);
}
