/** Apariencia: automática (la del teléfono), clara u oscura. Se guarda aparte de la partida. */
export type Theme = "auto" | "light" | "dark";
const KEY = "universal-theme";

export function getTheme(): Theme {
  try { const v = localStorage.getItem(KEY); if (v === "light" || v === "dark") return v; } catch { /* sin almacenamiento */ }
  return "auto";
}

/** ¿Se está viendo oscuro ahora? */
export function isDark(theme: Theme = getTheme()): boolean {
  return theme === "dark" || (theme === "auto" && typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches);
}

/** Aplica el tema al documento y al color de la barra del navegador. */
export function applyTheme(theme: Theme = getTheme()): void {
  const root = document.documentElement;
  if (theme === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", isDark(theme) ? "#151514" : "#1A1A1A");
}

export function setTheme(theme: Theme): void {
  try { if (theme === "auto") localStorage.removeItem(KEY); else localStorage.setItem(KEY, theme); } catch { /* sin almacenamiento */ }
  applyTheme(theme);
}

/** Con el tema automático, sigue los cambios del teléfono mientras la app está abierta. */
export function watchSystemTheme(): void {
  if (typeof matchMedia !== "function") return;
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (getTheme() === "auto") applyTheme("auto"); });
}
