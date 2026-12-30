import { describe, expect, it } from 'vitest';
import { parseTheme } from './theme';

describe('parseTheme', () => {
  it.each(['dark', 'light'])('accepts %s', (theme) => {
    expect(parseTheme(theme)).toBe(theme);
  });

  it.each([['sepia'], [''], [null], [1], [{ theme: 'light' }]])('rejects %j', (value) => {
    expect(parseTheme(value)).toBeUndefined();
  });
});
