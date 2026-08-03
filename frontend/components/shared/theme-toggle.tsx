"use client";

import { useEffect, useState } from "react";
import { isDarkMode, toggleTheme } from "@/lib/theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDark(isDarkMode());
    setMounted(true);
  }, []);

  function toggle() {
    setDark(toggleTheme());
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className="flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[var(--border)] text-base text-[var(--text-high)] transition hover:border-[var(--text-medium)]"
    >
      {/* Render a stable glyph until mounted to avoid hydration mismatch. */}
      <span aria-hidden>{mounted && dark ? "\u2600\uFE0E" : "\u263D"}</span>
    </button>
  );
}
