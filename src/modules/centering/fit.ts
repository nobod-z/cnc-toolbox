import type { CenteringSuccess } from './math';

/** From this deviation the fit is flagged as a measuring error or an oval part. */
export const RESIDUAL_LIMIT_UM = 20;
/**
 * With 4 points the errors follow a pattern fixed by the angles alone, whichever
 * reading is wrong, so blaming the largest one would be a guess.
 */
export const MIN_POINTS_TO_BLAME = 5;

export interface FitError {
  /** Largest error as printed, one decimal. */
  maxUm: number;
  noticeable: boolean;
  /** Likely wrong reading; null when nothing is noticeable or no point stands out. */
  worstId: string | null;
}

/** Rounded as displayed, so a flag always agrees with the printed value. */
export const roundUm = (value: number): number => Math.round(value * 10) / 10;

/** null for 3 points, where the fit is always exact. */
export function assessFit(result: CenteringSuccess): FitError | null {
  if (!result.residuals || result.maxResidualUm === null) return null;
  const maxUm = roundUm(result.maxResidualUm);
  const noticeable = maxUm >= RESIDUAL_LIMIT_UM;
  const worst = result.residuals.filter(({ residualUm }) => roundUm(Math.abs(residualUm)) === maxUm);
  const blame = noticeable && result.residuals.length >= MIN_POINTS_TO_BLAME && worst.length === 1;
  return { maxUm, noticeable, worstId: blame ? worst[0]!.id : null };
}
