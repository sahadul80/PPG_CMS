"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

type Theme = "light" | "dark";
type ThemeContextValue = { theme: Theme; toggleTheme: () => void; setTheme: (theme: Theme) => void };

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "ppg-theme-preference";

export function PpgThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");

  const applyTheme = useCallback((nextTheme: Theme, persist: boolean) => {
    setThemeState(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.style.colorScheme = nextTheme;
    if (persist) {
      try { window.localStorage.setItem(STORAGE_KEY, nextTheme); } catch { /* Storage may be disabled. */ }
    }
  }, []);

  useEffect(() => {
    let preference: string | null = null;
    try { preference = window.localStorage.getItem(STORAGE_KEY); } catch { /* Use system preference. */ }
    const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    applyTheme(preference === "dark" || preference === "light" ? preference : systemDark ? "dark" : "light", false);

    if (!preference) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = (event: MediaQueryListEvent) => {
        let savedPreference: string | null = null;
        try { savedPreference = window.localStorage.getItem(STORAGE_KEY); } catch { /* Follow system if storage is unavailable. */ }
        if (savedPreference === "dark" || savedPreference === "light") return;
        applyTheme(event.matches ? "dark" : "light", false);
      };
      media.addEventListener?.("change", onChange);
      return () => media.removeEventListener?.("change", onChange);
    }
  }, [applyTheme]);

  const toggleTheme = useCallback(() => applyTheme(theme === "dark" ? "light" : "dark", true), [applyTheme, theme]);
  const value = useMemo(() => ({ theme, toggleTheme, setTheme: (next: Theme) => applyTheme(next, true) }), [theme, toggleTheme, applyTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function usePpgTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("usePpgTheme must be used inside PpgThemeProvider");
  return context;
}

export const PPG_THEME_INIT = `(() => { try { const saved = localStorage.getItem('${STORAGE_KEY}'); const dark = saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; } catch {} })();`;
