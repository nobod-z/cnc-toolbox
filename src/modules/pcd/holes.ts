/** Hole markers on the dial. Units are viewBox units, y points up. */

export const RING = 120;
/** At 320px screens one unit is about 0.73px, so this still gives a 44px target. */
export const HIT_RADIUS = 31;
const MAX_RADIUS = 14;
const MIN_RADIUS = 3;
/** Smallest marker with room for a two-digit number. */
const NUMBER_RADIUS = 11;
/** Below one half, so that neighbors never touch. */
const SHARE_OF_GAP = 0.42;

export interface Marker {
  x: number;
  y: number;
  radius: number;
  /** False where holes are too close together; those are drawn as plain dots. */
  numbered: boolean;
}

/** Each marker is sized by the distance to its nearest neighbor. */
export function placeMarkers(anglesDeg: readonly number[]): Marker[] {
  const places = anglesDeg.map((angleDeg) => {
    const t = (angleDeg * Math.PI) / 180;
    return { x: RING * Math.cos(t), y: RING * Math.sin(t) };
  });
  return places.map((place, i) => {
    const gap = Math.min(
      ...places.filter((_, j) => j !== i).map((p) => Math.hypot(p.x - place.x, p.y - place.y)),
    );
    const radius = Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, gap * SHARE_OF_GAP));
    return { ...place, radius, numbered: radius >= NUMBER_RADIUS };
  });
}

/** Index of the marker a tap belongs to, or null when none is near. */
export function nearestMarker(markers: readonly Marker[], x: number, y: number): number | null {
  let nearest: number | null = null;
  let best = HIT_RADIUS;
  markers.forEach((marker, i) => {
    const distance = Math.hypot(marker.x - x, marker.y - y);
    if (distance <= best) {
      best = distance;
      nearest = i;
    }
  });
  return nearest;
}
