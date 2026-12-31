import { normalizeAngle, parseAngle, parseNumber, toggleSign } from './input';
import { solveCentering, type CenteringMode, type CenteringResult } from './math';

export const STORAGE_KEY = 'cnc-helper.centering.v1';
export const MIN_POINTS = 3;
export const MAX_POINTS = 12;
/** Longest accepted text; generous, because the inputs allow far less. */
const MAX_STORED_READING_LENGTH = 32;
/** Mirrors the solver's limit for "same probing position"; a test pins the two together. */
const DUPLICATE_ANGLE_DEG = 0.5;

/** Drag grid in degrees; null means no snapping. */
export type Snap = 5 | 15 | null;

export interface PointInput {
  id: string;
  /** Last valid angle in [0, 360). */
  angleDeg: number;
  /** Angle text while it is being typed, otherwise null. */
  angleDraft: string | null;
  /** Reading exactly as typed; empty means not measured. */
  reading: string;
}

export interface CenteringState {
  points: PointInput[];
  mode: CenteringMode;
  snap: Snap;
}

export interface Preset {
  label: string;
  angles: readonly number[];
}

export const PRESETS: readonly Preset[] = [
  { label: '3×120°', angles: [0, 120, 240] },
  { label: '4×90°', angles: [0, 90, 180, 270] },
  { label: 'Oblúk 180°', angles: [0, 90, 180] },
];

function pointsAt(angles: readonly number[]): PointInput[] {
  return angles.map((angleDeg, i) => ({
    id: `p${i + 1}`,
    angleDeg,
    angleDraft: null,
    reading: '',
  }));
}

export function createDefaultState(): CenteringState {
  return { points: pointsAt([0, 120, 240]), mode: 'hole', snap: 15 };
}

/** Angles are kept to a thousandth of a degree, so sums of gaps may drift by a few of them. */
const SPACING_TOLERANCE_DEG = 0.005;

/** Gaps between neighboring angles all the way around, starting at the smallest angle. */
function gapsOf(angles: readonly number[]): number[] {
  const sorted = [...angles].sort((a, b) => a - b);
  return sorted.map((angle, i) => (sorted[i + 1] ?? sorted[0]! + 360) - angle);
}

/** Compares spacing only: a layout turned as a whole is still the same preset. */
export function matchesSpacing(angles: readonly number[], preset: readonly number[]): boolean {
  if (angles.length !== preset.length) return false;
  const gaps = gapsOf(angles);
  const wanted = gapsOf(preset);
  return wanted.some((_, turn) =>
    gaps.every(
      (gap, i) => Math.abs(gap - wanted[(i + turn) % wanted.length]!) < SPACING_TOLERANCE_DEG,
    ),
  );
}

/** The preset the points form in any rotation, or null for a custom layout. */
export function findPreset(points: readonly PointInput[]): Preset | null {
  const angles = points.map((point) => point.angleDeg);
  return PRESETS.find((preset) => matchesSpacing(angles, preset.angles)) ?? null;
}

export function isDefaultState(state: CenteringState): boolean {
  const initial = createDefaultState();
  return (
    state.mode === initial.mode &&
    state.snap === initial.snap &&
    state.points.length === initial.points.length &&
    state.points.every(
      (point, i) =>
        point.angleDeg === initial.points[i]?.angleDeg &&
        point.angleDraft === null &&
        point.reading === '',
    )
  );
}

/** Middle of the largest gap between neighboring angles, across 0 too. */
export function largestGapMidpoint(angles: readonly number[]): number {
  const sorted = [...angles].sort((a, b) => a - b);
  let start = 0;
  let largest = 0;
  sorted.forEach((angle, i) => {
    const next = sorted[i + 1] ?? (sorted[0] ?? 0) + 360;
    if (next - angle > largest) {
      largest = next - angle;
      start = angle;
    }
  });
  return normalizeAngle(start + largest / 2);
}

export type CenteringAction =
  | { type: 'setReading'; id: string; text: string }
  | { type: 'toggleSign'; id: string }
  | { type: 'typeAngle'; id: string; text: string }
  | { type: 'commitAngle'; id: string }
  | { type: 'dragAngle'; id: string; angleDeg: number }
  | { type: 'addPoint' }
  | { type: 'removePoint'; id: string }
  | { type: 'applyPreset'; angles: readonly number[] }
  | { type: 'setMode'; mode: CenteringMode }
  | { type: 'setSnap'; snap: Snap }
  | { type: 'clear' };

function updatePoint(
  state: CenteringState,
  id: string,
  change: (point: PointInput) => Partial<PointInput>,
): CenteringState {
  return {
    ...state,
    points: state.points.map((point) => (point.id === id ? { ...point, ...change(point) } : point)),
  };
}

function nextId(points: readonly PointInput[]): string {
  return `p${Math.max(0, ...points.map((point) => Number(point.id.slice(1)))) + 1}`;
}

export function centeringReducer(state: CenteringState, action: CenteringAction): CenteringState {
  switch (action.type) {
    case 'setReading':
      return updatePoint(state, action.id, () => ({ reading: action.text }));
    case 'toggleSign':
      return updatePoint(state, action.id, (point) => ({ reading: toggleSign(point.reading) }));
    case 'typeAngle':
      return updatePoint(state, action.id, (point) => ({
        angleDraft: action.text,
        angleDeg: parseAngle(action.text) ?? point.angleDeg,
      }));
    case 'commitAngle': {
      const point = state.points.find((p) => p.id === action.id);
      if (!point || point.angleDraft === null) return state;
      return updatePoint(state, action.id, () => ({ angleDraft: null }));
    }
    case 'dragAngle': {
      const point = state.points.find((p) => p.id === action.id);
      if (point?.angleDraft === null && point.angleDeg === action.angleDeg) return state;
      return updatePoint(state, action.id, () => ({
        angleDeg: action.angleDeg,
        angleDraft: null,
      }));
    }
    case 'addPoint':
      if (state.points.length >= MAX_POINTS) return state;
      return {
        ...state,
        points: [
          ...state.points,
          {
            id: nextId(state.points),
            angleDeg: largestGapMidpoint(state.points.map((point) => point.angleDeg)),
            angleDraft: null,
            reading: '',
          },
        ],
      };
    case 'removePoint':
      if (state.points.length <= MIN_POINTS) return state;
      return { ...state, points: state.points.filter((point) => point.id !== action.id) };
    case 'applyPreset':
      // Already selected, perhaps turned: a stray tap must not cost the readings.
      if (
        matchesSpacing(
          state.points.map((point) => point.angleDeg),
          action.angles,
        )
      ) {
        return state;
      }
      // Old readings belong to the old angles, so they never survive a preset.
      return { ...state, points: pointsAt(action.angles) };
    case 'setMode':
      return { ...state, mode: action.mode };
    case 'setSnap':
      return { ...state, snap: action.snap };
    case 'clear':
      return createDefaultState();
  }
}

/** Missing or invalid values go in as NaN; the solver then names the points. */
export function solveState(state: CenteringState): CenteringResult {
  return solveCentering(
    state.mode,
    state.points.map((point) => ({
      id: point.id,
      angleDeg:
        point.angleDraft === null ? point.angleDeg : (parseAngle(point.angleDraft) ?? Number.NaN),
      deviationUm: parseNumber(point.reading) ?? Number.NaN,
    })),
  );
}

/** Index pairs of points that share one probing position. */
export function findDuplicateAngles(angles: readonly number[]): [number, number][] {
  const pairs: [number, number][] = [];
  angles.forEach((a, i) => {
    angles.forEach((b, j) => {
      if (j <= i) return;
      const low = Math.min(a, b);
      const high = Math.max(a, b);
      if (Math.min(high - low, low + 360 - high) < DUPLICATE_ANGLE_DEG) pairs.push([i, j]);
    });
  });
  return pairs;
}

export function toStored(state: CenteringState): unknown {
  return {
    points: state.points.map(({ angleDeg, reading }) => ({ angleDeg, reading })),
    mode: state.mode,
    snap: state.snap,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Stored data is untrusted: anything unexpected rejects the whole value. */
export function parseStored(value: unknown): CenteringState | undefined {
  if (!isRecord(value)) return undefined;
  const { points, mode, snap } = value;
  if (mode !== 'hole' && mode !== 'boss') return undefined;
  if (snap !== 5 && snap !== 15 && snap !== null) return undefined;
  if (!Array.isArray(points)) return undefined;
  if (points.length < MIN_POINTS || points.length > MAX_POINTS) return undefined;

  const parsed: PointInput[] = [];
  for (const point of points as unknown[]) {
    if (!isRecord(point)) return undefined;
    const { angleDeg, reading } = point;
    if (typeof angleDeg !== 'number' || !(angleDeg >= 0 && angleDeg < 360)) return undefined;
    // Unfinished or invalid text is kept: the UI marks it, the user can fix it.
    if (typeof reading !== 'string' || reading.length > MAX_STORED_READING_LENGTH) return undefined;
    parsed.push({ id: `p${parsed.length + 1}`, angleDeg, angleDraft: null, reading });
  }
  return { points: parsed, mode, snap };
}
