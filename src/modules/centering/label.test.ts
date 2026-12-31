import { describe, expect, it } from 'vitest';
import { ARROW_MAX, ARROW_MIN, clearance, crossesXAxis, placeLabel } from './label';

const LAYOUTS: Record<string, number[]> = {
  '3x120': [0, 120, 240],
  '4x90': [0, 90, 180, 270],
  arc: [0, 90, 180],
  '12 points': Array.from({ length: 12 }, (_, i) => i * 30),
};

describe('placeLabel', () => {
  it.each(Object.entries(LAYOUTS))('covers neither markers nor the arrow: %s', (_name, markers) => {
    let tightest = Infinity;
    for (let arrow = 0; arrow < 360; arrow += 1) {
      for (const length of [ARROW_MIN, 57, ARROW_MAX]) {
        for (const width of [62, 70]) {
          const box = placeLabel(arrow, length, width, 16, markers);
          tightest = Math.min(tightest, clearance(box, arrow, length, markers));
        }
      }
    }
    expect(tightest).toBeGreaterThan(0);
  });

  it.each(['3x120', '4x90', 'arc'])('stays off the X axis, which would read as a minus: %s', (name) => {
    const crossing = Array.from({ length: 360 }, (_, arrow) => arrow).filter((arrow) =>
      [ARROW_MIN, 57, ARROW_MAX].some((length) =>
        crossesXAxis(placeLabel(arrow, length, 62, 16, LAYOUTS[name]!)),
      ),
    );
    expect(crossing).toEqual([]);
  });
});
