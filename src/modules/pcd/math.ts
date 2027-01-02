/**
 * Bolt circle (PCD) math: hole coordinates on a full circle or an arc.
 * Conventions and limits: docs/architecture.md, "PCD math".
 *
 * Machine view from above: +X right, +Y up, 0 deg on +X, angles grow CCW.
 */

export interface PcdInput {
  centerXMm: number;
  centerYMm: number;
  diameterMm: number;
  /** Number of holes, 3 to 24. */
  count: number;
  /** Direction of hole 1; any finite angle. */
  startAngleDeg: number;
  /** Angle from the first hole to the last; 360 (default) means a full circle. */
  spanDeg?: number;
}

export type PcdField = keyof PcdInput;

export interface PcdHole {
  /** 1..N, counterclockwise from the start angle. */
  number: number;
  /** In [0, 360). */
  angleDeg: number;
  /** Unrounded; rounding belongs to display. */
  xMm: number;
  yMm: number;
}

export interface PcdSuccess {
  ok: true;
  holes: PcdHole[];
}

export type PcdErrorCode =
  | 'NON_FINITE_INPUT'
  | 'INVALID_DIAMETER'
  | 'INVALID_COUNT'
  | 'INVALID_SPAN';

export interface PcdFailure {
  ok: false;
  error: {
    code: PcdErrorCode;
    /** Offending inputs, where specific ones can be blamed. */
    fields: PcdField[];
  };
}

export type PcdResult = PcdSuccess | PcdFailure;

const MIN_HOLES = 3;
const MAX_HOLES = 24;
const FULL_CIRCLE_DEG = 360;

/** Wraps to [0, 360). The second modulo matters: -1e-15 + 360 rounds to 360. */
function normalizeDeg(angleDeg: number): number {
  return ((angleDeg % 360) + 360) % 360;
}

function fail(code: PcdErrorCode, fields: PcdField[] = []): PcdFailure {
  return { ok: false, error: { code, fields } };
}

/** Never throws and never returns NaN or Infinity. */
export function solvePcd(input: PcdInput): PcdResult {
  const { centerXMm, centerYMm, diameterMm, count, startAngleDeg } = input;
  const spanDeg = input.spanDeg ?? FULL_CIRCLE_DEG;

  const values: [PcdField, number][] = [
    ['centerXMm', centerXMm],
    ['centerYMm', centerYMm],
    ['diameterMm', diameterMm],
    ['count', count],
    ['startAngleDeg', startAngleDeg],
    ['spanDeg', spanDeg],
  ];
  const nonFinite = values.filter(([, value]) => !Number.isFinite(value)).map(([field]) => field);
  if (nonFinite.length > 0) return fail('NON_FINITE_INPUT', nonFinite);
  if (diameterMm <= 0) return fail('INVALID_DIAMETER', ['diameterMm']);
  if (!Number.isInteger(count) || count < MIN_HOLES || count > MAX_HOLES) {
    return fail('INVALID_COUNT', ['count']);
  }
  if (spanDeg <= 0 || spanDeg > FULL_CIRCLE_DEG) return fail('INVALID_SPAN', ['spanDeg']);

  // An arc has holes on both ends; on a full circle the ends are the same hole.
  const stepDeg = spanDeg === FULL_CIRCLE_DEG ? spanDeg / count : spanDeg / (count - 1);
  const startDeg = normalizeDeg(startAngleDeg);
  const radiusMm = diameterMm / 2;

  const holes = Array.from({ length: count }, (_, i): PcdHole => {
    const angleDeg = normalizeDeg(startDeg + i * stepDeg);
    const angleRad = (angleDeg * Math.PI) / 180;
    return {
      number: i + 1,
      angleDeg,
      // "+ 0" turns -0 into 0.
      xMm: centerXMm + radiusMm * Math.cos(angleRad) + 0,
      yMm: centerYMm + radiusMm * Math.sin(angleRad) + 0,
    };
  });

  // Finite but absurdly large inputs can still overflow the sums above.
  if (!holes.every((hole) => Number.isFinite(hole.xMm) && Number.isFinite(hole.yMm))) {
    return fail('NON_FINITE_INPUT');
  }

  return { ok: true, holes };
}
