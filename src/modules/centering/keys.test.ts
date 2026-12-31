import { describe, expect, it } from 'vitest';
import { appendKey, eraseKey, MAX_INPUT_LENGTH } from './keys';

describe('appendKey', () => {
  it.each([
    ['', '5', '5'],
    ['-', '1', '-1'],
    ['12', '.', '12.'],
    ['', '.', '.'],
  ])('%j + %s = %j', (text, key, expected) => {
    expect(appendKey(text, key)).toBe(expected);
  });

  it.each(['1.5', '1,'])('keeps a single decimal separator in %j', (text) => {
    expect(appendKey(text, '.')).toBe(text);
  });

  it('stops at the input length limit', () => {
    const full = '1'.repeat(MAX_INPUT_LENGTH);
    expect(appendKey(full, '2')).toBe(full);
  });
});

describe('eraseKey', () => {
  it('removes the last character and tolerates empty text', () => {
    expect(eraseKey('-12')).toBe('-1');
    expect(eraseKey('')).toBe('');
  });
});
