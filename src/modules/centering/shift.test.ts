import { describe, expect, it } from 'vitest';
import type { CenteringSuccess } from './math';
import { describeShift } from './shift';

function result(shiftXMm: number, shiftYMm: number, shiftAngleDeg = 0): CenteringSuccess {
  return {
    ok: true,
    shiftXMm,
    shiftYMm,
    shiftRadiusMm: Math.hypot(shiftXMm, shiftYMm),
    shiftAngleDeg,
    dialZeroUm: 0,
    residuals: null,
    maxResidualUm: null,
    narrowArcWarning: false,
  };
}

describe('describeShift', () => {
  it('returns null when both axes print as zero', () => {
    expect(describeShift(result(0.0004, -0.0004))).toBeNull();
  });

  it('prints an unsigned magnitude', () => {
    expect(describeShift(result(-0.003, -0.004, 233.13))).toEqual({
      magnitude: '0.005',
      angle: '233.1',
    });
  });

  it('wraps an angle that rounds up to a full turn', () => {
    expect(describeShift(result(0.01, 0, 359.97))?.angle).toBe('0.0');
  });
});
