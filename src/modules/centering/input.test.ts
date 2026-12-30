import { describe, expect, it } from 'vitest';
import { isUnfinished, normalizeAngle, parseAngle, parseNumber, snapAngle, toggleSign } from './input';

describe('parseNumber', () => {
  it.each<[string, number]>([
    ['15', 15],
    ['+15', 15],
    ['-20', -20],
    ['\u221220', -20],
    ['15,5', 15.5],
    ['15.5', 15.5],
    ['12,', 12],
    [',5', 0.5],
    [' - 1 0 ', -10],
    ['1\u00a0000', 1000],
    ['-0', 0],
  ])('%j -> %d', (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });

  it.each(['', ' ', '-', '+', ',', '-.', 'abc', '1,2,3', '1.2,3', '--1', '1-', '1e3', '0x10', 'Infinity', 'NaN'])(
    'rejects %j',
    (text) => {
      expect(parseNumber(text)).toBeNull();
    },
  );

  it('rejects digits that overflow instead of returning Infinity', () => {
    expect(parseNumber('9'.repeat(400))).toBeNull();
  });
});

describe('isUnfinished', () => {
  it.each(['', '-', '+', '\u2212', ',', '-.'])('%j can still become a number', (text) => {
    expect(isUnfinished(text)).toBe(true);
  });
  it.each(['a', '--', '12', '1-'])('%j is not unfinished', (text) => {
    expect(isUnfinished(text)).toBe(false);
  });
});

describe('angles', () => {
  it.each<[number, number]>([
    [-30, 330],
    [360, 0],
    [725, 5],
    [-360, 0],
    [-1e-9, 0],
    [359.9999, 0],
    [37.125, 37.125],
  ])('normalizes %d to %d', (angle, expected) => {
    expect(normalizeAngle(angle)).toBe(expected);
  });

  it('parses typed angles without snapping them', () => {
    expect(parseAngle('37,3')).toBe(37.3);
    expect(parseAngle('-30')).toBe(330);
    expect(parseAngle('')).toBeNull();
  });

  it.each<[number, number | null, number]>([
    [37, 15, 30],
    [38, 15, 45],
    [37, 5, 35],
    [353, 15, 0],
    [-8, 15, 345],
    [37.26, null, 37.3],
  ])('snaps %d with step %s to %d', (angle, step, expected) => {
    expect(snapAngle(angle, step)).toBe(expected);
  });
});

describe('toggleSign', () => {
  it.each([
    ['15,5', '-15,5'],
    ['-15,5', '15,5'],
    ['+3', '-3'],
    ['\u22123', '3'],
    ['', '-'],
    ['-', ''],
  ])('%j -> %j', (text, expected) => {
    expect(toggleSign(text)).toBe(expected);
  });
});
