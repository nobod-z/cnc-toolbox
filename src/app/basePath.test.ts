import { describe, expect, it } from 'vitest';
import { normalizeBasePath } from '../../vite.config';

describe('normalizeBasePath', () => {
  it.each([undefined, '', ' ', '/', '//'])('treats %j as the domain root', (value) => {
    expect(normalizeBasePath(value)).toBe('/');
  });

  it.each(['/cnc-toolbox/', '/cnc-toolbox', 'cnc-toolbox/', 'cnc-toolbox', '//cnc-toolbox//'])(
    'normalizes %j',
    (value) => {
      expect(normalizeBasePath(value)).toBe('/cnc-toolbox/');
    },
  );

  it('keeps nested folders and dots in names', () => {
    expect(normalizeBasePath('tools/cnc.helper_2')).toBe('/tools/cnc.helper_2/');
  });

  it.each([
    'https://example.com/app/',
    // What Git Bash on Windows makes of "/cnc-toolbox/".
    'C:/Program Files/Git/cnc-toolbox/',
    './',
    '../up',
    'a//b',
    'a?b',
    'a b',
  ])('rejects %j', (value) => {
    expect(() => normalizeBasePath(value)).toThrow('Invalid VITE_BASE_PATH');
  });
});
