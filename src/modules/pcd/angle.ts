import { normalizeAngle } from '../../shared/console/input';

/** Three decimals in [0, 360). Wrapped after rounding, so 359.9999 prints as 0.000. */
export function formatAngle(angleDeg: number): string {
  return normalizeAngle(angleDeg).toFixed(3);
}
