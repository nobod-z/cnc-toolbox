import { formatMm, type CenteringSuccess } from './math';

export interface Shift {
  /** Unsigned length in millimeters, three decimals. */
  magnitude: string;
  /** Degrees counterclockwise from +X in [0, 360), one decimal. */
  angle: string;
}

/**
 * The shift as printed, or null when both axes read zero. Judged by the printed
 * values, so the drawing and the callouts never contradict the readout.
 */
export function describeShift(result: CenteringSuccess): Shift | null {
  if (formatMm(result.shiftXMm) === '0.000' && formatMm(result.shiftYMm) === '0.000') return null;
  return {
    magnitude: formatMm(result.shiftRadiusMm).replace('+', ''),
    // Wrapped after rounding, so 359.96 prints as 0.0, not 360.0.
    angle: ((Math.round(result.shiftAngleDeg * 10) % 3600) / 10).toFixed(1),
  };
}
