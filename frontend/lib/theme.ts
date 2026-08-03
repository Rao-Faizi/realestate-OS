/** Client-side dark/light theme helpers (FTLD 8.3.3). */

export const THEME_STORAGE_KEY = "theme";

export function isDarkMode(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

export function setDarkMode(dark: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, dark ? "dark" : "light");
  } catch {
    // Private mode — session-only toggle still applies.
  }
}

/** Toggle theme; returns the new dark-mode state. */
export function toggleTheme(): boolean {
  const next = !isDarkMode();
  setDarkMode(next);
  return next;
}
