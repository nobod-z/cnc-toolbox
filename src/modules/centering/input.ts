/** Parsing of hand-typed numbers. Accepts "," and "." and any whitespace. */

const NUMBER = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/;

/** Drops whitespace and turns a typographic minus into a plain one. */
function clean(text: string): string {
  return text.replace(/\s/g, '').replace(/\u2212/g, '-');
}

/** Returns null for empty, unfinished ("-") or invalid text. Never NaN. */
export function parseNumber(text: string): number | null {
  const cleaned = clean(text);
  if (!NUMBER.test(cleaned)) return null;
  const value = Number(cleaned.replace(',', '.'));
  // "+ 0" turns -0 into 0.
  return Number.isFinite(value) ? value + 0 : null;
}

/** True for text that can still become a number, so it is not an error yet. */
export function isUnfinished(text: string): boolean {
  return /^[+-]?[.,]?$/.test(clean(text));
}

/** Wraps to [0, 360) and drops float noise below a thousandth of a degree. */
export function normalizeAngle(angleDeg: number): number {
  const rounded = Math.round((angleDeg % 360) * 1000) / 1000;
  return Math.round(((rounded + 360) % 360) * 1000) / 1000;
}

export function parseAngle(text: string): number | null {
  const value = parseNumber(text);
  return value === null ? null : normalizeAngle(value);
}

/** Flips the sign of a reading as text; needed where the keypad has no minus. */
export function toggleSign(text: string): string {
  const cleaned = clean(text);
  return cleaned.startsWith('-') ? cleaned.slice(1) : `-${cleaned.replace(/^\+/, '')}`;
}

/** Step of dragging and of the keypad's angle keys. Typed angles are never rounded to it. */
export const ANGLE_STEP_DEG = 5;

export function snapAngle(angleDeg: number): number {
  return normalizeAngle(Math.round(angleDeg / ANGLE_STEP_DEG) * ANGLE_STEP_DEG);
}
