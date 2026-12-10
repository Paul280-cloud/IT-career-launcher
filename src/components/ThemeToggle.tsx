import { useState } from "react";
import { applyTheme, loadTheme, saveTheme, type Theme } from "../lib/theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => loadTheme());

  function toggle() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
    saveTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={theme === "dark"}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-on-surface hover:bg-surface-container"
    >
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}
