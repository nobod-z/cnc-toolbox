import { describe, expect, it } from 'vitest';
import {
  formatMm,
  solveCentering,
  type CenteringMode,
  type CenteringResult,
  type CenteringSuccess,
  type ProbePoint,
} from './math';

/** Builds points from [angleDeg, deviationUm] pairs. */
function points(...pairs: [number, number][]): ProbePoint[] {
  return pairs.map(([angleDeg, deviationUm], i) => ({ id: `p${i + 1}`, angleDeg, deviationUm }));
}

/**
 * Simulates readings from geometry, independently of the solver. The feature
 * center sits at (exUm, eyUm) relative to the spindle. A boss reaches further
 * towards the dial on that side (+); a bore wall is further away there (-).
 */
function simulate(
  mode: CenteringMode,
  exUm: number,
  eyUm: number,
  anglesDeg: number[],
  dialZeroUm = 0,
): ProbePoint[] {
  const direction = mode === 'boss' ? 1 : -1;
  return points(
    ...anglesDeg.map((angle): [number, number] => {
      const t = (angle * Math.PI) / 180;
      return [angle, dialZeroUm + direction * (exUm * Math.cos(t) + eyUm * Math.sin(t))];
    }),
  );
}

function expectOk(result: CenteringResult): CenteringSuccess {
  if (!result.ok) throw new Error(`Expected success, got ${result.error.code}`);
  return result;
}

function expectError(result: CenteringResult) {
  if (result.ok) throw new Error('Expected an error, got success');
  return result.error;
}

describe('solveCentering: recovers a known eccentricity', () => {
  // The spindle must always travel to the feature center, whatever the mode.
  const layouts: [string, number[]][] = [
    ['3x120', [0, 120, 240]],
    ['4x90', [0, 90, 180, 270]],
    ['asymmetric 180 arc', [0, 40, 110, 180]],
    ['negative and >360 angles', [-90, 405, 540]],
  ];
  const modes: CenteringMode[] = ['hole', 'boss'];

  for (const mode of modes) {
    it.each(layouts)(`${mode}, %s`, (_name, angles) => {
      const result = expectOk(solveCentering(mode, simulate(mode, 30, -40, angles, 7)));
      expect(result.shiftXMm).toBeCloseTo(0.03, 10);
      expect(result.shiftYMm).toBeCloseTo(-0.04, 10);
      expect(result.shiftRadiusMm).toBeCloseTo(0.05, 10);
      expect(result.shiftAngleDeg).toBeCloseTo(306.8698976, 6);
      expect(result.dialZeroUm).toBeCloseTo(7, 9);
      expect(result.narrowArcWarning).toBe(false);
    });
  }
});

describe('solveCentering: sign convention', () => {
  // +15 um on the +X side, -15 um on the -X side.
  const readings = points([0, 15], [90, 0], [180, -15], [270, 0]);

  it('moves -X for a hole, because the wall is closer on +X', () => {
    const result = expectOk(solveCentering('hole', readings));
    expect(result.shiftXMm).toBeCloseTo(-0.015, 12);
    expect(result.shiftYMm).toBeCloseTo(0, 12);
    expect(result.shiftAngleDeg).toBeCloseTo(180, 9);
  });

  it('moves +X for a boss, because it protrudes on +X', () => {
    const result = expectOk(solveCentering('boss', readings));
    expect(result.shiftXMm).toBeCloseTo(0.015, 12);
    expect(result.shiftYMm).toBeCloseTo(0, 12);
  });

  it('gives exactly opposite shifts for the same readings', () => {
    const skewed = points([10, 12], [130, -4], [250, 31]);
    const hole = expectOk(solveCentering('hole', skewed));
    const boss = expectOk(solveCentering('boss', skewed));
    expect(hole.shiftXMm).toBe(-boss.shiftXMm);
    expect(hole.shiftYMm).toBe(-boss.shiftYMm);
    expect(hole.shiftRadiusMm).toBe(boss.shiftRadiusMm);
  });

  it('treats +Y (C90) independently of +X', () => {
    const result = expectOk(solveCentering('boss', points([0, 0], [90, 20], [180, 0], [270, -20])));
    expect(result.shiftXMm).toBeCloseTo(0, 12);
    expect(result.shiftYMm).toBeCloseTo(0.02, 12);
    expect(result.shiftAngleDeg).toBeCloseTo(90, 9);
  });
});

describe('solveCentering: direction range', () => {
  it('never reports 360 when rounding noise puts +X slightly below the axis', () => {
    for (const mode of ['hole', 'boss'] as const) {
      for (let angle = 0; angle < 360; angle += 15) {
        const t = (angle * Math.PI) / 180;
        const readings = simulate(mode, 15 * Math.cos(t), 15 * Math.sin(t), [0, 90, 180, 270]);
        const { shiftAngleDeg } = expectOk(solveCentering(mode, readings));
        expect(shiftAngleDeg).toBeGreaterThanOrEqual(0);
        expect(shiftAngleDeg).toBeLessThan(360);
        const error = Math.abs(shiftAngleDeg - angle);
        expect(Math.min(error, 360 - error)).toBeLessThan(1e-6);
      }
    }
  });

  it('reports a clean zero, without -0, when all readings are identical', () => {
    for (const mode of ['hole', 'boss'] as const) {
      const result = expectOk(solveCentering(mode, points([0, 8], [120, 8], [240, 8])));
      expect(result.shiftXMm).toBe(0);
      expect(result.shiftYMm).toBe(0);
      expect(result.shiftRadiusMm).toBe(0);
      expect(result.shiftAngleDeg).toBe(0);
      expect(result.dialZeroUm).toBeCloseTo(8, 12);
    }
  });
});

describe('solveCentering: dial zero invariance', () => {
  it.each([250, -250, 0.5])('is unaffected by adding %d um to every reading', (offset) => {
    const base = points([0, 12], [75, -3], [160, 22], [290, 5]);
    const moved = base.map((p) => ({ ...p, deviationUm: p.deviationUm + offset }));
    const before = expectOk(solveCentering('hole', base));
    const after = expectOk(solveCentering('hole', moved));
    expect(after.shiftXMm).toBeCloseTo(before.shiftXMm, 12);
    expect(after.shiftYMm).toBeCloseTo(before.shiftYMm, 12);
    expect(after.maxResidualUm).toBeCloseTo(before.maxResidualUm ?? NaN, 9);
    expect(after.dialZeroUm).toBeCloseTo(before.dialZeroUm + offset, 9);
  });
});

describe('solveCentering: residuals and ovality', () => {
  it('reports null for exactly 3 points', () => {
    const result = expectOk(solveCentering('hole', points([0, 5], [120, -8], [240, 11])));
    expect(result.residuals).toBeNull();
    expect(result.maxResidualUm).toBeNull();
  });

  it('is zero for a perfect circle with 4 points', () => {
    const result = expectOk(solveCentering('hole', simulate('hole', 30, 10, [0, 90, 180, 270])));
    expect(result.maxResidualUm).toBeCloseTo(0, 9);
  });

  it('separates a 6 um oval from the eccentricity', () => {
    const oval = simulate('boss', 20, 0, [0, 90, 180, 270]).map((p, i) => ({
      ...p,
      deviationUm: p.deviationUm + (i % 2 === 0 ? 6 : -6),
    }));
    const result = expectOk(solveCentering('boss', oval));
    expect(result.shiftXMm).toBeCloseTo(0.02, 12);
    expect(result.maxResidualUm).toBeCloseTo(6, 9);
    expect(result.residuals?.map((r) => r.id)).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(result.residuals?.map((r) => Math.round(r.residualUm))).toEqual([6, -6, 6, -6]);
  });

  it('shows closure error when the first point is measured again at 360', () => {
    const readings = points([0, 0], [120, 0], [240, 0], [360, 4]);
    // Both C0 readings pull equally, so each is half the difference away.
    expect(expectOk(solveCentering('hole', readings)).maxResidualUm).toBeCloseTo(2, 9);
  });
});

describe('solveCentering: invalid input', () => {
  it.each([0, 1, 2])('rejects %d points', (count) => {
    const input = points([0, 1], [90, 2], [180, 3]).slice(0, count);
    expect(expectError(solveCentering('hole', input)).code).toBe('TOO_FEW_POINTS');
  });

  it.each([NaN, Infinity, -Infinity])('rejects %d and names the point', (bad) => {
    const badAngle = expectError(solveCentering('hole', points([0, 1], [bad, 2], [180, 3])));
    expect(badAngle).toEqual({ code: 'NON_FINITE_INPUT', pointIds: ['p2'] });
    const badReading = expectError(solveCentering('hole', points([0, 1], [90, 2], [180, bad])));
    expect(badReading).toEqual({ code: 'NON_FINITE_INPUT', pointIds: ['p3'] });
  });

  it('reports overflow as an error instead of leaking NaN', () => {
    const huge = points([0, 1e308], [90, 1e308], [180, -1e308], [270, 1e308]);
    expect(expectError(solveCentering('hole', huge)).code).toBe('NON_FINITE_INPUT');
  });
});

describe('solveCentering: singular geometry', () => {
  it.each<[string, number[]]>([
    ['0 and 360 are the same position', [0, 360, 90]],
    ['identical points', [45, 45, 45]],
    ['only two distinct positions', [0, 180, 0, 180]],
    ['near-duplicate', [0, 0.4, 180]],
    ['near-duplicate across 0', [359.8, 0.1, 180]],
    ['negative duplicate', [-90, 270, 90]],
    ['distinct but hopelessly close', [0, 1, 2]],
  ])('%s', (_name, angles) => {
    const input = points(...angles.map((angle, i): [number, number] => [angle, i * 3]));
    expect(expectError(solveCentering('hole', input)).code).toBe('SINGULAR_GEOMETRY');
  });
});

describe('solveCentering: narrow arc warning', () => {
  it.each<[string, number[], boolean]>([
    ['40 deg arc', [0, 20, 40], true],
    ['20 deg arc across 0', [350, 0, 10], true],
    ['10 deg arc', [0, 5, 10], true],
    ['many points on a narrow arc', [0, 10, 20, 30, 40, 50], true],
    ['wide span, two points almost together', [0, 1, 180], true],
    ['exactly 60 deg', [0, 30, 60], false],
    ['exactly 60 deg across 0', [330, 0, 30], false],
    ['90 deg arc', [0, 45, 90], false],
    ['180 deg arc', [0, 90, 180], false],
    ['full circle', [0, 120, 240], false],
  ])('%s', (_name, angles, warning) => {
    const result = expectOk(solveCentering('boss', simulate('boss', 25, -10, angles)));
    expect(result.narrowArcWarning).toBe(warning);
    expect(result.shiftXMm).toBeCloseTo(0.025, 8);
    expect(result.shiftYMm).toBeCloseTo(-0.01, 8);
  });

  it('is not silenced by measuring the same poor positions repeatedly', () => {
    const once = [0, 10, 60];
    const repeated = [...once, ...once, ...once, ...once];
    for (const angles of [once, repeated]) {
      const result = expectOk(solveCentering('hole', simulate('hole', 5, 5, angles)));
      expect(result.narrowArcWarning).toBe(true);
    }
  });
});

describe('formatMm', () => {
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
