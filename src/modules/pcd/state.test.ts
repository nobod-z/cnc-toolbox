import { describe, expect, it } from 'vitest';
import { formatAngle } from './angle';
import {
  assess,
  changeGeometry,
  createDefaultState,
  fieldsOf,
  flipSign,
  isDefaultState,
  parseStored,
  solveState,
  stepAngle,
  toggleDone,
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

describe('done marks', () => {
  it('toggles one hole and keeps the order', () => {
    const marked = [4, 0, 2].reduce(toggleDone, stateOf());
    expect(marked.done).toEqual([0, 2, 4]);
    expect(toggleDone(marked, 2).done).toEqual([0, 4]);
    expect(isDefaultState({ ...createDefaultState(), done: [1] })).toBe(false);
  });

  it.each<Parameters<typeof changeGeometry>[1]>([
    { mode: 'arc' },
    { diameterMm: '101' },
    { count: '7' },
    { startAngleDeg: '5' },
    { spanDeg: '90' },
    { centerXMm: '1' },
    { centerYMm: '-1' },
  ])('%j drops all marks', (change) => {
    expect(changeGeometry(stateOf({ done: [0, 1] }), change)).toEqual(stateOf(change));
  });

  it('keeps the marks when the same value is typed again', () => {
    const state = stateOf({ done: [1] });
    expect(changeGeometry(state, { count: '6' })).toBe(state);
  });
});

describe('parseStored', () => {
  it.each<[string, unknown, number[]]>([
    ['saved marks', [0, 5], [0, 5]],
    ['data from before the marks', undefined, []],
    ['duplicates in any order', [3, 1, 3], [1, 3]],
    ['indices of no hole', [-1, 6, 1.5, 2, 1e9], [2]],
    ['wrong types', ['1', null, true, [2], 4], [4]],
    ['something else than a list', { 0: 1 }, []],
  ])('done: %s', (_name, done, expected) => {
    expect(parseStored({ ...stateOf(), done })).toEqual(stateOf({ done: expected }));
  });

  it('drops marks that belong to no valid result', () => {
    expect(parseStored({ ...stateOf({ diameterMm: '' }), done: [0] })?.done).toEqual([]);
  });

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
