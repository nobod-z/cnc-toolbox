export type Theme = 'dark' | 'light';

/** The inline script in index.html reads this key too; keep them in sync. */
export const THEME_KEY = 'cnc-helper.theme.v1';
export const DEFAULT_THEME: Theme = 'dark';

/** Browser chrome color per theme; matches --bg in app.css. */
const CHROME_COLOR: Record<Theme, string> = { dark: '#0b0c0e', light: '#f6f7f8' };

export function parseTheme(value: unknown): Theme | undefined {
  return value === 'dark' || value === 'light' ? value : undefined;
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', CHROME_COLOR[theme]);
}
