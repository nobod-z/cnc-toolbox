import { describe, expect, it } from 'vitest';
import { parseTheme, THEME_KEY } from '../app/theme';
import { readStored, writeStored } from './storage';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  });
}

const blockedStorage = () => {
  throw new Error('SecurityError');
};

describe('storage with the theme parser', () => {
  it('round-trips a valid value', () => {
    const storage = fakeStorage();
    expect(writeStored(THEME_KEY, 'light', storage)).toBe(true);
    expect(readStored(THEME_KEY, parseTheme, 'dark', storage)).toBe('light');
  });

  it.each([
    ['missing', undefined],
    ['invalid JSON', '{oops'],
    ['unknown theme', '"sepia"'],
    ['wrong type', '{"theme":"light"}'],
    ['JSON null', 'null'],
  ])('falls back when the value is %s', (_name, raw) => {
    const storage = fakeStorage(raw === undefined ? {} : { [THEME_KEY]: raw });
    expect(readStored(THEME_KEY, parseTheme, 'dark', storage)).toBe('dark');
  });

  it('survives blocked storage', () => {
    expect(readStored(THEME_KEY, parseTheme, 'dark', blockedStorage)).toBe('dark');
    expect(writeStored(THEME_KEY, 'light', blockedStorage)).toBe(false);
  });
});
