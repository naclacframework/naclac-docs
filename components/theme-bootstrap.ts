// Server-safe pieces of the light/dark mode setup: the storage key, the
// preference type and the inline script that applies the mode before first paint.

export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

export function themeBootstrapScript(defaultPref: ThemePreference, strict: boolean): string {
  const start = strict
    ? JSON.stringify(defaultPref)
    : `localStorage.getItem('${THEME_STORAGE_KEY}') || ${JSON.stringify(defaultPref)}`;
  return `
(function () {
  try {
    var pref = ${start};
    var resolved = pref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : pref;
    document.documentElement.classList.add(resolved);
  } catch (e) {}
})();
`;
}
