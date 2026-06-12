export type Theme = "light" | "dark";

const KEY = "whenda.theme";
const media = window.matchMedia("(prefers-color-scheme: dark)");

function storedPref(): Theme | null {
  const v = localStorage.getItem(KEY);
  return v === "light" || v === "dark" ? v : null;
}

function systemTheme(): Theme {
  return media.matches ? "dark" : "light";
}

export function initialTheme(): Theme {
  return storedPref() ?? systemTheme();
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", theme === "dark" ? "#0a0c11" : "#f7f8fa");
}

/**
 * Toggling to what the system already prefers clears the override, so the
 * app silently goes back to following the system (and macOS auto light/dark).
 */
export function saveToggled(next: Theme): void {
  if (next === systemTheme()) localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, next);
}

/** Follow live system changes while no manual override is set. */
export function onSystemThemeChange(cb: (theme: Theme) => void): () => void {
  const handler = () => {
    if (storedPref() === null) cb(systemTheme());
  };
  media.addEventListener("change", handler);
  return () => media.removeEventListener("change", handler);
}
