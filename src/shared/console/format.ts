/**
 * Formats millimeters for a DRO-style readout: "+0.015", "-0.015", "0.000".
 * Halves round away from zero, so equal and opposite values read alike.
 * The only implementation; the centering module's math.ts re-exports it.
 */
export function formatMm(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const magnitude = Math.round(Math.abs(value) * 1000) / 1000;
  if (magnitude === 0) return '0.000';
  return `${value < 0 ? '-' : '+'}${magnitude.toFixed(3)}`;
}

/** For the screen: a real minus is as wide as the plus, so the sign cannot be overlooked. */
export function displayMm(value: number): string {
  return formatMm(value).replace('-', '−');
}
