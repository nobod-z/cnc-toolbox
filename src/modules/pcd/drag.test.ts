import { describe, expect, it } from 'vitest';
import { draggedText, dragTargetOf, pickHandle, turnBetween } from './drag';
import { placeMarkers, RING } from './holes';
import { createDefaultState, type PcdState } from './state';

const stateOf = (overrides: Partial<PcdState>): PcdState => ({
  ...createDefaultState(),
  diameterMm: '100',
  ...overrides,
});
const markersAt = (count: number, spanDeg = 360) =>
  placeMarkers(
    Array.from(
      { length: count },
      (_, i) => i * (spanDeg === 360 ? 360 / count : spanDeg / (count - 1)),
    ),
  );
const at = (angleDeg: number) => {
  const t = (angleDeg * Math.PI) / 180;
  return [RING * Math.cos(t), RING * Math.sin(t)] as const;
};

describe('dragTargetOf', () => {
  it('turns the circle by hole 1 or the selected hole', () => {
    const targets = [0, 1, 2, 3].map((i) => dragTargetOf('circle', i, 4, 2));
    expect(targets).toEqual(['startAngleDeg', null, 'startAngleDeg', null]);
  });

  it('moves only the ends of an arc, whatever is selected', () => {
    const targets = [0, 1, 2, 3].map((i) => dragTargetOf('arc', i, 4, 1));
    expect(targets).toEqual(['startAngleDeg', null, null, 'spanDeg']);
  });
});

describe('pickHandle', () => {
  it('finds nothing away from the holes that move', () => {
    const markers = markersAt(4);
    expect(pickHandle(markers, 0, 0, 'circle', 0)).toBeNull();
    expect(pickHandle(markers, ...at(90), 'circle', 0)).toBeNull();
    expect(pickHandle(markers, ...at(90), 'circle', 1)).toBe(1);
    expect(pickHandle(markers, ...at(0), 'circle', 1)).toBe(0);
  });

  it('leaves a numbered neighbor its own area among 24 holes', () => {
    const markers = markersAt(24);
    expect(pickHandle(markers, ...at(15), 'circle', 0)).toBeNull();
    expect(pickHandle(markers, ...at(4), 'circle', 0)).toBe(0);
  });

  it('prefers the selected end where the ends overlap, else the nearer one', () => {
    const markers = markersAt(8, 355);
    expect(pickHandle(markers, ...at(0), 'arc', 7)).toBe(7);
    expect(pickHandle(markers, ...at(355), 'arc', 0)).toBe(0);
    expect(pickHandle(markers, ...at(356), 'arc', 3)).toBe(7);
    expect(pickHandle(markers, ...at(359), 'arc', 3)).toBe(0);
  });

  it('grabs an end through crowded dots', () => {
    const markers = markersAt(24, 60);
    expect(markers[1]!.numbered).toBe(false);
    expect(pickHandle(markers, ...at(5), 'arc', 10)).toBe(0);
  });
});

describe('turnBetween', () => {
  it.each([
    [350, 10, 20],
    [10, 350, -20],
    [-170, 170, -20],
    [0, 90, 90],
  ])('%d to %d is %d', (from, to, turn) => {
    expect(turnBetween(from, to)).toBe(turn);
  });
});

describe('draggedText', () => {
  it.each([
    ['0', -7, '355'],
    ['355', 8, '5'],
    ['12.3', 1, '15'],
    ['-30', 0, '330'],
    ['725', 2, '5'],
    ['0', 90, '90'],
  ])('snaps start %s turned by %d to %s', (startAngleDeg, turn, expected) => {
    expect(draggedText('startAngleDeg', stateOf({ startAngleDeg }), turn)).toBe(expected);
  });

  it.each([
    ['90', 11, '100'],
    ['90', -200, '5'],
    ['90', 400, '360'],
    ['355', 5, '360'],
    ['92,5', 1, '95'],
  ])('keeps span %s turned by %d within 5 to 360: %s', (spanDeg, turn, expected) => {
    expect(draggedText('spanDeg', stateOf({ mode: 'arc', spanDeg }), turn)).toBe(expected);
  });

  it('continues a 360 span from where the last hole is drawn', () => {
    const state = stateOf({ mode: 'arc', spanDeg: '360', count: '6' });
    expect(draggedText('spanDeg', state, -10)).toBe('290');
    expect(draggedText('spanDeg', state, 60)).toBe('360');
  });
});
