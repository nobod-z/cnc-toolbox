import { describe, expect, it } from 'vitest';
import { assessFit } from './fit';
import { solveCentering } from './math';

/** Evenly spaced points on an off-center circle, with extra error on some readings. */
function fitOf(count: number, errors: Record<number, number>) {
  const result = solveCentering(
    'hole',
    Array.from({ length: count }, (_, i) => {
      const angleDeg = (i * 360) / count;
      const deviationUm = 12 * Math.cos((angleDeg * Math.PI) / 180) + (errors[i] ?? 0);
      return { id: `p${i + 1}`, angleDeg, deviationUm };
    }),
  );
  if (!result.ok) throw new Error(result.error.code);
  return assessFit(result);
}

describe('assessFit', () => {
  it('has nothing to say about 3 points', () => {
    expect(fitOf(3, { 0: 500 })).toBeNull();
  });

  it('never blames one of 4 points, however large the error', () => {
    expect(fitOf(4, { 1: 500 })).toEqual({ maxUm: 125, noticeable: true, worstId: null });
  });

  // Documents how sensitive RESIDUAL_LIMIT_UM is: the fit absorbs 3/N of a single error.
  it.each([
    [5, 49.9],
    [6, 39.9],
    [8, 32],
  ])('with %d even points the smallest single error caught is %d um', (count, smallest) => {
    const caught = (tenths: number) => fitOf(count, { 1: tenths / 10 })?.noticeable;
    let tenths = 1;
    while (!caught(tenths)) tenths += 1;
    expect(tenths / 10).toBe(smallest);
    expect(fitOf(count, { 1: smallest })?.worstId).toBe('p2');
  });

  it('blames nobody when several points are equally far off, as on an oval part', () => {
    const oval = { 0: 40, 2: -40, 4: 40, 6: -40 };
    expect(fitOf(8, oval)).toMatchObject({ noticeable: true, worstId: null });
  });
});
