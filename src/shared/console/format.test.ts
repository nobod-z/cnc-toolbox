import { describe, expect, it } from 'vitest';
import { displayMm, formatMm } from './format';

describe('formatMm', () => {
  // The same table as in the centering module's math.test.ts.
  it.each<[number, string]>([
    [0.015, '+0.015'],
    [-0.015, '-0.015'],
    [12.3456, '+12.346'],
    [-1, '-1.000'],
    [0, '0.000'],
    [-0, '0.000'],
    [0.0004, '0.000'],
    [-0.0004, '0.000'],
    [0.0075, '+0.008'],
    [-0.0075, '-0.008'],
    [NaN, '—'],
    [Infinity, '—'],
  ])('%d -> %s', (value, expected) => {
    expect(formatMm(value)).toBe(expected);
  });
});

describe('displayMm', () => {
  it('uses a real minus and leaves the rest alone', () => {
    expect(displayMm(-43.3013)).toBe('−43.301');
    expect(displayMm(43.3013)).toBe('+43.301');
    expect(displayMm(-0.0001)).toBe('0.000');
  });
});
