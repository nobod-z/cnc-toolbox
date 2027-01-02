import { describe, expect, it } from 'vitest';
import { solvePcd, type PcdField, type PcdHole, type PcdInput, type PcdResult } from './math';

/** A valid full circle; each test overrides what it is about. */
function input(overrides: Partial<PcdInput> = {}): PcdInput {
  return { centerXMm: 0, centerYMm: 0, diameterMm: 100, count: 4, startAngleDeg: 0, ...overrides };
}

function expectOk(result: PcdResult): PcdHole[] {
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}`);
  return result.holes;
}

function expectError(result: PcdResult) {
  if (result.ok) throw new Error('Expected an error, got success');
  return result.error;
}

function expectCoordinates(holes: PcdHole[], expected: [number, number][]) {
  expect(holes).toHaveLength(expected.length);
  holes.forEach((hole, i) => {
    expect(hole.xMm).toBeCloseTo(expected[i]?.[0] ?? NaN, 9);
    expect(hole.yMm).toBeCloseTo(expected[i]?.[1] ?? NaN, 9);
  });
}

function expectAngles(holes: PcdHole[], expected: number[]) {
  expect(holes).toHaveLength(expected.length);
  holes.forEach((hole, i) => expect(hole.angleDeg).toBeCloseTo(expected[i] ?? NaN, 9));
}

describe('solvePcd: full circle', () => {
  it('starts on +X and goes counterclockwise', () => {
    const holes = expectOk(solvePcd(input()));
    expect(holes.map((hole) => hole.number)).toEqual([1, 2, 3, 4]);
    expectAngles(holes, [0, 90, 180, 270]);
    expectCoordinates(holes, [
      [50, 0],
      [0, 50],
      [-50, 0],
      [0, -50],
    ]);
  });

  it('is the default span', () => {
    expect(solvePcd(input({ count: 7 }))).toEqual(solvePcd(input({ count: 7, spanDeg: 360 })));
  });

  it.each([3, 24])('spreads %d holes evenly without duplicates', (count) => {
    const holes = expectOk(
      solvePcd(input({ count, centerXMm: 12.5, centerYMm: -7, startAngleDeg: 17 })),
    );
    expect(holes.map((hole) => hole.number)).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    const chord = 100 * Math.sin(Math.PI / count);
    holes.forEach((hole, i) => {
      expect(Math.hypot(hole.xMm - 12.5, hole.yMm + 7)).toBeCloseTo(50, 9);
      // Includes last to first, so the circle closes with the same spacing.
      const next = holes[(i + 1) % count] ?? hole;
      expect(Math.hypot(next.xMm - hole.xMm, next.yMm - hole.yMm)).toBeCloseTo(chord, 9);
    });
  });
});

describe('solvePcd: arc', () => {
  it('puts holes on both ends of the span', () => {
    const holes = expectOk(solvePcd(input({ spanDeg: 90 })));
    expectAngles(holes, [0, 30, 60, 90]);
    expectCoordinates(holes, [
      [50, 0],
      [43.30127018922193, 25],
      [25, 43.30127018922193],
      [0, 50],
    ]);
  });

  it('crosses 0 deg', () => {
    expectAngles(expectOk(solvePcd(input({ count: 3, startAngleDeg: 330, spanDeg: 60 }))), [
      330, 0, 30,
    ]);
  });

  it.each([3, 24])('reaches the end of the span with %d holes', (count) => {
    const holes = expectOk(solvePcd(input({ count, startAngleDeg: 10, spanDeg: 180 })));
    expect(holes).toHaveLength(count);
    expect(holes[0]?.angleDeg).toBeCloseTo(10, 9);
    expect(holes[count - 1]?.angleDeg).toBeCloseTo(190, 9);
  });
});

describe('solvePcd: center and start angle', () => {
  it('offsets every hole by the center', () => {
    const holes = expectOk(solvePcd(input({ centerXMm: 120.5, centerYMm: -30.25, diameterMm: 80 })));
    expectCoordinates(holes, [
      [160.5, -30.25],
      [120.5, 9.75],
      [80.5, -30.25],
      [120.5, -70.25],
    ]);
  });

  it.each<[number, number[]]>([
    [-90, [270, 0, 90, 180]],
    [450, [90, 180, 270, 0]],
    [360, [0, 90, 180, 270]],
    [45, [45, 135, 225, 315]],
  ])('wraps start angle %d', (startAngleDeg, angles) => {
    expectAngles(expectOk(solvePcd(input({ startAngleDeg }))), angles);
  });

  it('keeps angles in [0, 360) despite rounding noise', () => {
    for (let count = 3; count <= 24; count += 1) {
      for (const startAngleDeg of [-1e-15, 0, 0.1, 15, 359.9, -720]) {
        for (const hole of expectOk(solvePcd(input({ count, startAngleDeg })))) {
          expect(hole.angleDeg).toBeGreaterThanOrEqual(0);
          expect(hole.angleDeg).toBeLessThan(360);
        }
      }
    }
  });

  it('never returns -0', () => {
    const holes = expectOk(solvePcd(input({ centerXMm: -0, centerYMm: -0, startAngleDeg: -0 })));
    expect(holes[0]?.yMm).toBe(0);
    expect(holes[0]?.angleDeg).toBe(0);
  });
});

describe('solvePcd: invalid input', () => {
  const fields: PcdField[] = [
    'centerXMm',
    'centerYMm',
    'diameterMm',
    'count',
    'startAngleDeg',
    'spanDeg',
  ];

  it.each(fields)('rejects a non-finite %s and names it', (field) => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(expectError(solvePcd(input({ [field]: bad })))).toEqual({
        code: 'NON_FINITE_INPUT',
        fields: [field],
      });
    }
  });

  it('names every empty field at once', () => {
    const empty = Object.fromEntries(fields.map((field) => [field, NaN]));
    expect(expectError(solvePcd(input(empty)))).toEqual({ code: 'NON_FINITE_INPUT', fields });
  });

  it.each([0, -0, -100])('rejects diameter %d', (diameterMm) => {
    expect(expectError(solvePcd(input({ diameterMm })))).toEqual({
      code: 'INVALID_DIAMETER',
      fields: ['diameterMm'],
    });
  });

  it.each([-3, 0, 1, 2, 25, 3.5])('rejects count %d', (count) => {
    expect(expectError(solvePcd(input({ count })))).toEqual({
      code: 'INVALID_COUNT',
      fields: ['count'],
    });
  });

  it.each([0, -90, 360.001, 720])('rejects span %d', (spanDeg) => {
    expect(expectError(solvePcd(input({ spanDeg })))).toEqual({
      code: 'INVALID_SPAN',
      fields: ['spanDeg'],
    });
  });

  it('reports overflow as an error instead of leaking Infinity', () => {
    const huge = input({ centerXMm: Number.MAX_VALUE, diameterMm: Number.MAX_VALUE });
    expect(expectError(solvePcd(huge))).toEqual({ code: 'NON_FINITE_INPUT', fields: [] });
  });
});
