/** Dial dragging without React. Angles are in degrees CCW from +X, positions in viewBox units, y up. */
import { ANGLE_STEP_DEG, parseNumber, snapAngle } from '../../shared/console/input';
import { HIT_RADIUS, nearestMarker, type Marker } from './holes';
import type { PcdMode, PcdState } from './state';

export type DragTarget = 'startAngleDeg' | 'spanDeg';

const FULL_CIRCLE_DEG = 360;

/** The field that dragging this hole changes, or null when the hole stays put. */
export function dragTargetOf(
  mode: PcdMode,
  index: number,
  count: number,
  selected: number,
): DragTarget | null {
  if (mode === 'arc') {
    if (index === 0) return 'startAngleDeg';
    return index === count - 1 ? 'spanDeg' : null;
  }
  return index === 0 || index === selected ? 'startAngleDeg' : null;
}

/**
 * The hole a press takes hold of, or null to leave the swipe to the page. A numbered
 * hole that stays put keeps its own area, so a swipe over hole 2 never turns hole 1.
 */
export function pickHandle(
  markers: readonly Marker[],
  x: number,
  y: number,
  mode: PcdMode,
  selected: number,
): number | null {
  const movable = (i: number) => dragTargetOf(mode, i, markers.length, selected) !== null;
  const distance = (i: number) => Math.hypot(markers[i]!.x - x, markers[i]!.y - y);
  const nearest = nearestMarker(markers, x, y);
  if (nearest === null || (!movable(nearest) && markers[nearest]!.numbered)) return null;
  const within = markers
    .map((_, i) => i)
    .filter((i) => movable(i) && distance(i) <= HIT_RADIUS)
    .sort((a, b) => distance(a) - distance(b));
  return within.includes(selected) ? selected : (within[0] ?? null);
}

/** Shortest turn between two directions, in [-180, 180), so the 0/360 seam is no jump. */
export function turnBetween(fromDeg: number, toDeg: number): number {
  return ((((toDeg - fromDeg + 180) % 360) + 360) % 360) - 180;
}

/**
 * The field's text after its hole was turned by `turnDeg` since the press. `pressed`
 * is the state at the press. Only a dragged value is rounded to the step.
 */
export function draggedText(target: DragTarget, pressed: PcdState, turnDeg: number): string {
  if (target === 'startAngleDeg') {
    return String(snapAngle((parseNumber(pressed.startAngleDeg) ?? 0) + turnDeg));
  }
  const span = parseNumber(pressed.spanDeg) ?? FULL_CIRCLE_DEG;
  // At 360 the holes spread evenly, so the last one is drawn a step short of the span.
  const count = parseNumber(pressed.count) ?? 1;
  const drawn = span === FULL_CIRCLE_DEG ? span - FULL_CIRCLE_DEG / count : span;
  // Not snapAngle: it would turn 360 into 0.
  const snapped = Math.round((drawn + turnDeg) / ANGLE_STEP_DEG) * ANGLE_STEP_DEG;
  return String(Math.min(FULL_CIRCLE_DEG, Math.max(ANGLE_STEP_DEG, snapped)));
}
