/** Placement of the magnitude label on the dial. Units are viewBox units, y points up. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Radius of the ring the markers sit on, and of the largest marker with its outline. */
export const MARKER_RING = 120;
export const MARKER_RADIUS = 22;
/** The arrow length is only indicative; the upper limit leaves room for the label. */
export const ARROW_MIN = 46;
export const ARROW_MAX = 64;
const GAP = 6;
/** Directions from the tip, relative to the arrow: beside it first, then ahead and behind. */
const DIRECTIONS = [90, -90, 70, -70, 50, -50, 110, -110, 30, -30, 130, -130, 150, -150];
const SHAFT_STEPS = [0, 0.2, 0.4, 0.6, 0.8, 1];

const rad = (deg: number) => (deg * Math.PI) / 180;

/** Distance from a point to the box; 0 inside it. */
export function distanceTo(box: Box, x: number, y: number): number {
  const dx = Math.max(0, Math.abs(x - box.x) - box.width / 2);
  const dy = Math.max(0, Math.abs(y - box.y) - box.height / 2);
  return Math.hypot(dx, dy);
}

/** Free space around the box, up to the nearest marker or the arrow. Negative if they overlap. */
export function clearance(
  box: Box,
  arrowDeg: number,
  length: number,
  markers: readonly number[],
): number {
  const toMarkers = markers.map(
    (deg) =>
      distanceTo(box, MARKER_RING * Math.cos(rad(deg)), MARKER_RING * Math.sin(rad(deg))) -
      MARKER_RADIUS,
  );
  // The head is 6 wide on each side of the shaft.
  const toArrow = SHAFT_STEPS.map(
    (t) =>
      distanceTo(box, t * length * Math.cos(rad(arrowDeg)), t * length * Math.sin(rad(arrowDeg))) -
      (t === 0.8 ? 6 : 0),
  );
  return Math.min(...toMarkers, ...toArrow);
}

/** The horizontal axis running into the number would read as a minus sign. */
export const crossesXAxis = (box: Box) => Math.abs(box.y) < box.height / 2 + 1;
const crossesYAxis = (box: Box) => Math.abs(box.x) < box.width / 2 + 1;

/**
 * Center of the label next to the arrow tip. Never covering a marker or the arrow
 * comes first, then staying off the X axis, then off the Y axis.
 */
export function placeLabel(
  arrowDeg: number,
  length: number,
  width: number,
  height: number,
  markers: readonly number[],
): Box {
  let best: { box: Box; score: number } | null = null;
  for (const direction of DIRECTIONS) {
    const t = rad(arrowDeg + direction);
    // Pushes the box out until its nearest edge clears the tip.
    const reach = GAP + (Math.abs(Math.cos(t)) * width + Math.abs(Math.sin(t)) * height) / 2;
    const box: Box = {
      x: length * Math.cos(rad(arrowDeg)) + reach * Math.cos(t),
      y: length * Math.sin(rad(arrowDeg)) + reach * Math.sin(t),
      width,
      height,
    };
    const free = clearance(box, arrowDeg, length, markers);
    // Free spots score 0 to 3; occupied ones below 0, by how little room they have.
    const score =
      free >= 3 ? (crossesXAxis(box) ? 0 : 2) + (crossesYAxis(box) ? 0 : 1) : free - 3;
    if (score === 3) return box;
    if (!best || score > best.score) best = { box, score };
  }
  return best!.box;
}
