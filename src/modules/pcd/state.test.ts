import { describe, expect, it } from 'vitest';
import { formatAngle } from './angle';
import {
  assess,
  createDefaultState,
  fieldsOf,
  flipSign,
  isDefaultState,
  parseStored,
  solveState,
  stepAngle,
  type PcdState,
} from './state';

const stateOf = (overrides: Partial<PcdState> = {}): PcdState => ({
  ...createDefaultState(),
  diameterMm: '100',
  ...overrides,
});
const check = (overrides: Partial<PcdState>) => {
  const state = stateOf(overrides);
  const result = solveState(state);
  const { messages, invalid } = assess(state, result);
  return { ok: result.ok, texts: messages.map((m) => m.text), tones: messages.map((m) => m.tone), invalid };
};

describe('solveState', () => {
  it('has no result until a diameter is entered', () => {
    const state = createDefaultState();
    expect(solveState(state).ok).toBe(false);
    expect(assess(state, solveState(state)).messages).toEqual([
      { tone: 'info', text: 'Zadajte: priemer.' },
    ]);
  });

  it.each(['100', '100,0', '100.', '100,', ' 1 00'])('reads %j as 100', (diameterMm) => {
    expect(solveState(stateOf({ diameterMm }))).toEqual(solveState(stateOf()));
  });

  it('uses the span only for an arc', () => {
    expect(solveState(stateOf({ spanDeg: 'x' })).ok).toBe(true);
    expect(solveState(stateOf({ spanDeg: 'x', mode: 'arc' })).ok).toBe(false);
  });
});

describe('assess', () => {
  it('separates missing from invalid text and marks only the invalid', () => {
    expect(check({ diameterMm: '1,2.3', count: '', centerXMm: '-' })).toEqual({
      ok: false,
      texts: ['Neplatná hodnota: priemer.', 'Zadajte: počet dier, stred X0.'],
      tones: ['danger', 'info'],
      invalid: ['diameterMm'],
    });
  });

  it.each<[Partial<PcdState>, string, string]>([
    [{ diameterMm: '0' }, 'Priemer musí byť väčší ako 0.', 'diameterMm'],
    [{ diameterMm: '-5' }, 'Priemer musí byť väčší ako 0.', 'diameterMm'],
    [{ count: '2' }, 'Počet dier musí byť celé číslo od 3 do 24.', 'count'],
    [{ count: '25' }, 'Počet dier musí byť celé číslo od 3 do 24.', 'count'],
    [{ count: '4.5' }, 'Počet dier musí byť celé číslo od 3 do 24.', 'count'],
    [{ mode: 'arc', spanDeg: '0' }, 'Rozsah oblúka musí byť väčší ako 0° a najviac 360°.', 'spanDeg'],
    [{ mode: 'arc', spanDeg: '361' }, 'Rozsah oblúka musí byť väčší ako 0° a najviac 360°.', 'spanDeg'],
  ])('explains %j', (overrides, text, field) => {
    expect(check(overrides)).toEqual({ ok: false, texts: [text], tones: ['danger'], invalid: [field] });
  });

  it.each<[string, string[]]>([
    ['350', []],
    ['350.1', ['warning']],
    ['359.9', ['warning']],
    ['360', ['info']],
  ])('span %s gives %j and keeps the result', (spanDeg, tones) => {
    expect(check({ mode: 'arc', spanDeg })).toMatchObject({ ok: true, tones });
    // On a full circle the hidden span must not warn.
    expect(check({ spanDeg })).toMatchObject({ ok: true, tones: [] });
  });
});

describe('text helpers', () => {
  it('skips the span on a full circle', () => {
    expect(fieldsOf('circle')).not.toContain('spanDeg');
    expect(fieldsOf('arc')).toHaveLength(6);
  });

  it.each([
    ['0', '-'],
    ['', '-'],
    ['-', ''],
    ['12,5', '-12,5'],
    ['-12', '12'],
  ])('flips %j to %j', (text, expected) => {
    expect(flipSign(text)).toBe(expected);
  });

  it('wraps the start angle but limits the span', () => {
    expect(stepAngle('startAngleDeg', '0', -5)).toBe('355');
    expect(stepAngle('startAngleDeg', '-', 5)).toBe('5');
    expect(stepAngle('spanDeg', '358', 5)).toBe('360');
    expect(stepAngle('spanDeg', '5', -5)).toBe('5');
    expect(stepAngle('spanDeg', '37.2', 5)).toBe('42.2');
  });

  it('wraps an angle after rounding it', () => {
    expect(formatAngle(359.9999)).toBe('0.000');
    expect(formatAngle(360 / 7)).toBe('51.429');
  });
});

describe('parseStored', () => {
  it('restores what was saved, unfinished text included', () => {
    const state = stateOf({ mode: 'arc', centerXMm: '-', count: '12,' });
    expect(parseStored(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(isDefaultState(state)).toBe(false);
    expect(isDefaultState(createDefaultState())).toBe(true);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['a list', []],
    ['an unknown mode', { ...stateOf(), mode: 'spiral' }],
    ['a number instead of text', { ...stateOf(), count: 6 }],
    ['a missing field', { ...stateOf(), spanDeg: undefined }],
    ['overlong text', { ...stateOf(), diameterMm: '1'.repeat(33) }],
  ])('rejects %s', (_name, value) => {
    expect(parseStored(value)).toBeUndefined();
  });
});
