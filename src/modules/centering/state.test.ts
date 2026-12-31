import { describe, expect, it } from 'vitest';
import { solveCentering } from './math';
import {
  centeringReducer,
  createDefaultState,
  findDuplicateAngles,
  findPreset,
  isDefaultState,
  largestGapMidpoint,
  MAX_POINTS,
  parseStored,
  PRESETS,
  solveState,
  toStored,
  type CenteringAction,
  type CenteringState,
} from './state';

function run(state: CenteringState, ...actions: CenteringAction[]): CenteringState {
  return actions.reduce(centeringReducer, state);
}

const angles = (state: CenteringState) => state.points.map((point) => point.angleDeg);
const readings = (state: CenteringState) => state.points.map((point) => point.reading);

const measured = run(
  createDefaultState(),
  { type: 'setReading', id: 'p1', text: '0' },
  { type: 'setReading', id: 'p2', text: '15,5' },
  { type: 'setReading', id: 'p3', text: '-10' },
);

describe('largestGapMidpoint', () => {
  it.each<[number[], number]>([
    [[0, 120, 240], 60],
    [[0, 90, 180], 270],
    [[90, 180, 270], 0],
    [[240, 0, 100], 170],
    [[10, 20, 30], 200],
  ])('%j -> %d', (input, expected) => {
    expect(largestGapMidpoint(input)).toBe(expected);
  });
});

describe('points', () => {
  it('adds up to 12 points without ever creating a duplicate angle or id', () => {
    let state = createDefaultState();
    for (let i = 0; i < 20; i += 1) state = run(state, { type: 'addPoint' });
    expect(state.points).toHaveLength(MAX_POINTS);
    expect(findDuplicateAngles(angles(state))).toEqual([]);
    expect(new Set(state.points.map((point) => point.id)).size).toBe(MAX_POINTS);
  });

  it('keeps ids unique when a point is added after a removal', () => {
    const state = run(
      measured,
      { type: 'addPoint' },
      { type: 'removePoint', id: 'p1' },
      { type: 'addPoint' },
    );
    expect(state.points.map((point) => point.id)).toEqual(['p2', 'p3', 'p4', 'p5']);
    expect(readings(state)).toEqual(['15,5', '-10', '', '']);
  });

  it('never goes below 3 points', () => {
    expect(run(measured, { type: 'removePoint', id: 'p1' })).toBe(measured);
  });
});

describe('presets and clear', () => {
  it.each(PRESETS.map((preset) => [preset.label, preset.angles] as const))(
    '%s sets angles, clears readings, keeps mode and snap',
    (_label, presetAngles) => {
      const state = run(
        measured,
        { type: 'setMode', mode: 'boss' },
        { type: 'setSnap', snap: 5 },
        // Leaves every preset first; a selected one ignores the tap.
        { type: 'dragAngle', id: 'p1', angleDeg: 7 },
        { type: 'applyPreset', angles: presetAngles },
      );
      expect(angles(state)).toEqual(presetAngles);
      expect(readings(state).every((reading) => reading === '')).toBe(true);
      expect(state).toMatchObject({ mode: 'boss', snap: 5 });
    },
  );

  it.each<[string, number[], string | undefined]>([
    ['default', [0, 120, 240], '3×120°'],
    ['turned', [15, 135, 255], '3×120°'],
    ['turned past zero, any order', [350, 110, 230], '3×120°'],
    ['turned by a fraction', [33.333, 153.333, 273.333], '3×120°'],
    ['turned 4 points', [45, 135, 225, 315], '4×90°'],
    ['turned arc', [270, 0, 90], 'Oblúk 180°'],
    ['one point moved', [0, 120, 245], undefined],
    ['half a degree off', [0, 90.5, 180, 270], undefined],
    ['five points', [0, 72, 144, 216, 288], undefined],
  ])('recognizes the preset by spacing: %s', (_name, input, label) => {
    const points = input.map((angleDeg, i) => ({
      id: `p${i + 1}`,
      angleDeg,
      angleDraft: null,
      reading: '',
    }));
    expect(findPreset(points)?.label).toBe(label);
  });

  it('ignores a tap on the preset that is already selected, even when turned', () => {
    const turned = run(
      measured,
      { type: 'dragAngle', id: 'p1', angleDeg: 15 },
      { type: 'dragAngle', id: 'p2', angleDeg: 135 },
      { type: 'dragAngle', id: 'p3', angleDeg: 255 },
    );
    expect(run(turned, { type: 'applyPreset', angles: [0, 120, 240] })).toBe(turned);
    // Clearing is the way back to the unturned angles.
    expect(isDefaultState(turned)).toBe(false);
    expect(angles(run(turned, { type: 'clear' }))).toEqual([0, 120, 240]);
  });

  it('clear resets points, mode and snap', () => {
    const state = run(
      measured,
      { type: 'setMode', mode: 'boss' },
      { type: 'setSnap', snap: null },
      { type: 'clear' },
    );
    expect(state).toEqual(createDefaultState());
  });

  it('knows when there is nothing to clear', () => {
    const initial = createDefaultState();
    expect(isDefaultState(initial)).toBe(true);
    const changes: CenteringAction[] = [
      { type: 'setReading', id: 'p1', text: '-' },
      { type: 'typeAngle', id: 'p1', text: '' },
      { type: 'dragAngle', id: 'p1', angleDeg: 15 },
      { type: 'addPoint' },
      { type: 'setMode', mode: 'boss' },
      { type: 'setSnap', snap: null },
    ];
    for (const change of changes) expect(isDefaultState(run(initial, change))).toBe(false);
  });
});

describe('typing', () => {
  it.each(['', '-', '+', '12,'])('keeps %j as typed', (text) => {
    const state = run(measured, { type: 'setReading', id: 'p2', text });
    expect(state.points[1]?.reading).toBe(text);
  });

  it('keeps the angle text while typing and normalizes it on commit', () => {
    const typing = run(measured, { type: 'typeAngle', id: 'p1', text: '-30' });
    expect(typing.points[0]).toMatchObject({ angleDraft: '-30', angleDeg: 330 });
    const done = run(typing, { type: 'commitAngle', id: 'p1' });
    expect(done.points[0]).toMatchObject({ angleDraft: null, angleDeg: 330 });
  });

  it('gives no result while an angle is unfinished, then restores the last valid one', () => {
    const typing = run(measured, { type: 'typeAngle', id: 'p2', text: '' });
    expect(solveState(typing)).toEqual({
      ok: false,
      error: { code: 'NON_FINITE_INPUT', pointIds: ['p2'] },
    });
    const done = run(typing, { type: 'commitAngle', id: 'p2' });
    expect(done.points[1]?.angleDeg).toBe(120);
    expect(solveState(done).ok).toBe(true);
  });
});

describe('solveState', () => {
  it('treats empty readings as missing, not as zero', () => {
    expect(solveState(createDefaultState())).toEqual({
      ok: false,
      error: { code: 'NON_FINITE_INPUT', pointIds: ['p1', 'p2', 'p3'] },
    });
  });

  it('flips the shift between hole and boss', () => {
    const hole = solveState(measured);
    const boss = solveState(run(measured, { type: 'setMode', mode: 'boss' }));
    if (!hole.ok || !boss.ok) throw new Error('Expected two valid results');
    expect(hole.shiftXMm).not.toBe(0);
    expect(hole.shiftXMm).toBe(-boss.shiftXMm);
    expect(hole.shiftYMm).toBe(-boss.shiftYMm);
  });
});

describe('findDuplicateAngles', () => {
  it('returns every pair, also across 0', () => {
    expect(findDuplicateAngles([0, 90, 359.8, 90.2])).toEqual([
      [0, 2],
      [1, 3],
    ]);
  });

  // The solver does not export its limit, so this fails if the two drift apart.
  it.each<[number, number]>([
    [10, 10.499],
    [10, 10.5],
    [359.6, 0.099],
    [359.6, 0.1],
    [359.5, 0],
  ])('agrees with the solver for %d and %d', (a, b) => {
    const input = [a, b, 180].map((angleDeg, i) => ({ id: `p${i}`, angleDeg, deviationUm: 0 }));
    expect(findDuplicateAngles([a, b, 180]).length > 0).toBe(!solveCentering('hole', input).ok);
  });
});

describe('parseStored', () => {
  const stored = (change: object) => ({ ...(toStored(measured) as object), ...change });
  const point = { angleDeg: 0, reading: '' };

  it('round-trips through JSON', () => {
    expect(parseStored(JSON.parse(JSON.stringify(toStored(measured))))).toEqual(measured);
  });

  it('keeps unfinished text instead of throwing away the measurement', () => {
    const state = run(measured, { type: 'setReading', id: 'p1', text: '-' });
    expect(parseStored(toStored(state))).toEqual(state);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['a string', 'x'],
    ['an array', []],
    ['an empty object', {}],
    ['unknown mode', stored({ mode: 'slot' })],
    ['unknown snap', stored({ snap: 7 })],
    ['missing snap', stored({ snap: undefined })],
    ['points not an array', stored({ points: { length: 3 } })],
    ['too few points', stored({ points: [point, point] })],
    ['too many points', stored({ points: Array(13).fill(point) })],
    ['null point', stored({ points: [point, point, null] })],
    ['angle 360', stored({ points: [point, point, { ...point, angleDeg: 360 }] })],
    ['negative angle', stored({ points: [point, point, { ...point, angleDeg: -1 }] })],
    ['NaN angle', stored({ points: [point, point, { ...point, angleDeg: Number.NaN }] })],
    ['text angle', stored({ points: [point, point, { ...point, angleDeg: '90' }] })],
    ['numeric reading', stored({ points: [point, point, { ...point, reading: 5 }] })],
    ['oversized reading', stored({ points: [point, point, { ...point, reading: '1'.repeat(33) }] })],
  ])('rejects %s', (_name, value) => {
    expect(parseStored(value)).toBeUndefined();
  });
});
