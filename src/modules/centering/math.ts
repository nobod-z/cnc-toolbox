/**
 * Centering math: least-squares fit of dial indicator readings to spindle shift.
 * Full derivation, conventions and limits: docs/architecture.md, "Centering math".
 *
 * Machine view from above: +X right, +Y up, C0 on +X, angles grow CCW.
 * Readings are in micrometers; + means the plunger is more compressed.
 */

export type CenteringMode = 'hole' | 'boss';

export interface ProbePoint {
  id: string;
  angleDeg: number;
  deviationUm: number;
}

export interface PointResidual {
  id: string;
  residualUm: number;
}

export interface CenteringSuccess {
  ok: true;
  /** Move the spindle by this much, relative to its current position. */
  shiftXMm: number;
  shiftYMm: number;
  shiftRadiusMm: number;
  /** Direction of the shift in [0, 360); 0 when the shift is negligible. */
  shiftAngleDeg: number;
  /** Fitted constant term d0, i.e. the arbitrary dial zero. */
  dialZeroUm: number;
  /** null for exactly 3 points: the fit is exact, so there is nothing to check. */
  residuals: PointResidual[] | null;
  maxResidualUm: number | null;
  /** Points are poorly distributed, so small reading errors are amplified. */
  narrowArcWarning: boolean;
}

export type CenteringErrorCode = 'TOO_FEW_POINTS' | 'NON_FINITE_INPUT' | 'SINGULAR_GEOMETRY';

export interface CenteringFailure {
  ok: false;
  error: {
    code: CenteringErrorCode;
    /** Offending points, where specific ones can be blamed. */
    pointIds: string[];
  };
}

export type CenteringResult = CenteringSuccess | CenteringFailure;

const MIN_POINTS = 3;
/** Angles closer than this count as the same probing position. */
const DUPLICATE_TOLERANCE_DEG = 0.5;
const NARROW_ARC_DEG = 60;
/** Micrometers of center error per micrometer of reading noise. */
const WARN_ERROR_GAIN = 10;
const MAX_ERROR_GAIN = 1000;
const FLOAT_TOLERANCE = 1e-9;

/** Wraps to [0, 360). The second modulo matters: -1e-15 + 360 rounds to 360. */
function normalizeDeg(angleDeg: number): number {
  return ((angleDeg % 360) + 360) % 360;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function fail(code: CenteringErrorCode, pointIds: string[] = []): CenteringFailure {
  return { ok: false, error: { code, pointIds } };
}

/** Expects at least one normalized angle, sorted ascending. */
function describeAngles(sortedDeg: number[]): { distinctCount: number; spanDeg: number } {
  const first = sortedDeg[0] ?? 0;
  let distinctCount = 1;
  let lastDistinct = first;
  let previous = first;
  let largestGap = 0;

  for (const angle of sortedDeg) {
    largestGap = Math.max(largestGap, angle - previous);
    previous = angle;
    if (angle - lastDistinct >= DUPLICATE_TOLERANCE_DEG) {
      distinctCount += 1;
      lastDistinct = angle;
    }
  }

  // Close the circle: 359.9 and 0 are neighbors.
  largestGap = Math.max(largestGap, first + 360 - previous);
  if (distinctCount > 1 && first + 360 - lastDistinct < DUPLICATE_TOLERANCE_DEG) {
    distinctCount -= 1;
  }

  return { distinctCount, spanDeg: 360 - largestGap };
}

/**
 * Fits y = d0 + a*cos(theta) + b*sin(theta) and converts (a, b) to spindle shift.
 * Never throws and never returns NaN or Infinity.
 */
export function solveCentering(mode: CenteringMode, points: readonly ProbePoint[]): CenteringResult {
  const nonFinite = points.filter(
    (point) => !Number.isFinite(point.angleDeg) || !Number.isFinite(point.deviationUm),
  );
  if (points.length < MIN_POINTS) return fail('TOO_FEW_POINTS');
  if (nonFinite.length > 0) {
    return fail(
      'NON_FINITE_INPUT',
      nonFinite.map((point) => point.id),
    );
  }

  const angles = points.map((point) => normalizeDeg(point.angleDeg));
  const { distinctCount, spanDeg } = describeAngles([...angles].sort((p, q) => p - q));
  if (distinctCount < MIN_POINTS) return fail('SINGULAR_GEOMETRY');

  // Centering the regressors on their means eliminates d0 and reduces the 3x3
  // normal equations to an equivalent, better conditioned 2x2 system.
  const n = points.length;
  const cos = angles.map((angle) => Math.cos((angle * Math.PI) / 180));
  const sin = angles.map((angle) => Math.sin((angle * Math.PI) / 180));
  const readings = points.map((point) => point.deviationUm);
  const cosMean = sum(cos) / n;
  const sinMean = sum(sin) / n;
  const readingMean = sum(readings) / n;

  let scc = 0;
  let scs = 0;
  let sss = 0;
  let scy = 0;
  let ssy = 0;
  points.forEach((point, i) => {
    const dc = (cos[i] ?? 0) - cosMean;
    const ds = (sin[i] ?? 0) - sinMean;
    const dy = point.deviationUm - readingMean;
    scc += dc * dc;
    scs += dc * ds;
    sss += ds * ds;
    scy += dc * dy;
    ssy += ds * dy;
  });

  // Smaller eigenvalue = how well the worst-determined direction is covered.
  // Scaling by n/3 keeps the gain independent of repeated measurements.
  const lambdaMin = (scc + sss - Math.hypot(scc - sss, 2 * scs)) / 2;
  const errorGain = Math.sqrt(n / (3 * lambdaMin));
  // Negated so that NaN (lambdaMin rounded below zero) is rejected too.
  if (!(errorGain <= MAX_ERROR_GAIN)) return fail('SINGULAR_GEOMETRY');

  const determinant = scc * sss - scs * scs;
  const a = (scy * sss - ssy * scs) / determinant;
  const b = (ssy * scc - scy * scs) / determinant;
  const dialZeroUm = readingMean - a * cosMean - b * sinMean;

  // Hole: a compressed plunger on +X means the wall is close there, so move -X.
  // Boss: a compressed plunger on +X means the boss sticks out there, so move +X.
  const sign = mode === 'hole' ? -1 : 1;
  // "+ 0" turns -0 into 0.
  const shiftXMm = (sign * a) / 1000 + 0;
  const shiftYMm = (sign * b) / 1000 + 0;
  const shiftRadiusMm = Math.hypot(shiftXMm, shiftYMm);
  const shiftAngleDeg =
    shiftRadiusMm < FLOAT_TOLERANCE
      ? 0
      : normalizeDeg((Math.atan2(shiftYMm, shiftXMm) * 180) / Math.PI);

  let residuals: PointResidual[] | null = null;
  let maxResidualUm: number | null = null;
  if (n > MIN_POINTS) {
    residuals = points.map((point, i) => ({
      id: point.id,
      residualUm: point.deviationUm - (dialZeroUm + a * (cos[i] ?? 0) + b * (sin[i] ?? 0)),
    }));
    maxResidualUm = residuals.reduce((max, r) => Math.max(max, Math.abs(r.residualUm)), 0);
  }

  // Finite but absurdly large readings can still overflow the sums above.
  if (![shiftRadiusMm, dialZeroUm, maxResidualUm ?? 0].every(Number.isFinite)) {
    return fail('NON_FINITE_INPUT');
  }

  return {
    ok: true,
    shiftXMm,
    shiftYMm,
    shiftRadiusMm,
    shiftAngleDeg,
    dialZeroUm,
    residuals,
    maxResidualUm,
    narrowArcWarning: errorGain > WARN_ERROR_GAIN || spanDeg < NARROW_ARC_DEG - FLOAT_TOLERANCE,
  };
}

/**
 * Formats millimeters for a DRO-style readout: "+0.015", "-0.015", "0.000".
 * Halves round away from zero, so equal and opposite shifts read alike.
 */
export function formatMm(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const magnitude = Math.round(Math.abs(value) * 1000) / 1000;
  if (magnitude === 0) return '0.000';
  return `${value < 0 ? '-' : '+'}${magnitude.toFixed(3)}`;
}
