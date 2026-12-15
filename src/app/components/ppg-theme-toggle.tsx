"use client";

import { Moon, Sun } from "lucide-react";
import { usePpgTheme } from "./ppg-theme-provider";

export default function PpgThemeToggle({ className = "" }: { className?: string }) {
  const { theme, toggleTheme } = usePpgTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className={`ppg-theme-toggle ${className}`} onClick={toggleTheme} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} aria-pressed={theme === "dark"}>
      {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
