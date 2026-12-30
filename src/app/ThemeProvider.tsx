import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { readStored, writeStored } from '../shared/storage';
import { applyTheme, DEFAULT_THEME, parseTheme, THEME_KEY, type Theme } from './theme';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => readStored(THEME_KEY, parseTheme, DEFAULT_THEME));

  useLayoutEffect(() => applyTheme(theme), [theme]);

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    // If saving fails, the choice still holds until the app is closed.
    writeStored(THEME_KEY, next);
  };

  return <ThemeContext value={{ theme, toggleTheme }}>{children}</ThemeContext>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
