import { describe, expect, it } from 'vitest';
import { nearestMarker, placeMarkers } from './holes';

const spread = (count: number, step: number) => Array.from({ length: count }, (_, i) => i * step);

describe('placeMarkers', () => {
  it('puts +Y up and 0 deg on the right', () => {
    const [right, up] = placeMarkers([0, 90]);
    expect(right?.x).toBeCloseTo(120, 9);
    expect(up?.y).toBeCloseTo(120, 9);
  });

  it.each([3, 12, 24])('numbers all %d holes of a full circle without overlap', (count) => {
    const markers = placeMarkers(spread(count, 360 / count));
    expect(markers.every((marker) => marker.numbered)).toBe(true);
    markers.forEach((a, i) => {
      const b = markers[(i + 1) % count] ?? a;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      expect(a.radius + b.radius).toBeLessThan(distance);
      // The ring around the selected hole must not touch a neighbor either.
      expect(17 + b.radius).toBeLessThan(distance);
    });
  });

  it('shrinks crowded holes to dots without numbers', () => {
    const markers = placeMarkers(spread(24, 30 / 23));
    expect(markers.every((marker) => !marker.numbered && marker.radius >= 3)).toBe(true);
  });

  it('shrinks only the ends when just those meet', () => {
    const markers = placeMarkers(spread(6, 358 / 5));
    expect(markers.map((marker) => marker.numbered)).toEqual([false, true, true, true, true, false]);
  });
});

describe('nearestMarker', () => {
  const markers = placeMarkers([0, 15, 180]);

  it('picks the nearest one where hit areas overlap', () => {
    expect(nearestMarker(markers, 120, 2)).toBe(0);
    expect(nearestMarker(markers, 118, 28)).toBe(1);
  });

  it('ignores taps away from every marker', () => {
    expect(nearestMarker(markers, 0, 0)).toBeNull();
    expect(nearestMarker([], 120, 0)).toBeNull();
  });
});
