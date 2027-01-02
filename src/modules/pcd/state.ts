import {
  isUnfinished,
  normalizeAngle,
  parseNumber,
  toggleSign,
} from '../../shared/console/input';
import type { Tone } from '../../shared/console/StatusMessage';
import { solvePcd, type PcdResult } from './math';

export const STORAGE_KEY = 'cnc-helper.pcd.v1';
/** Longest accepted text; generous, because the inputs allow far less. */
const MAX_STORED_LENGTH = 32;
const FULL_CIRCLE_DEG = 360;
const MIN_STEPPED_SPAN_DEG = 5;
/** Ends of an arc closer than this are almost certainly a mistake. Hole size is unknown. */
const CLOSE_ENDS_DEG = 10;

export type PcdMode = 'circle' | 'arc';

/** Input fields in the order they are shown and stepped through. */
const FIELDS = ['diameterMm', 'count', 'startAngleDeg', 'spanDeg', 'centerXMm', 'centerYMm'] as const;

export type Field = (typeof FIELDS)[number];

/** Texts exactly as typed; empty means not entered. */
export type PcdState = {
  mode: PcdMode;
  /** Indices of the drilled holes, ascending. Valid only for the geometry they were marked on. */
  done: readonly number[];
} & Record<Field, string>;

/** Used in messages and as the keypad title. */
export const FIELD_NAMES: Record<Field, string> = {
  diameterMm: 'priemer',
  count: 'počet dier',
  startAngleDeg: 'začiatočný uhol',
  spanDeg: 'rozsah oblúka',
  centerXMm: 'stred X0',
  centerYMm: 'stred Y0',
};

/** No default diameter: coordinates must never come from a size nobody entered. */
export function createDefaultState(): PcdState {
  return {
    mode: 'circle',
    done: [],
    diameterMm: '',
    count: '6',
    startAngleDeg: '0',
    spanDeg: '180',
    centerXMm: '0',
    centerYMm: '0',
  };
}

export function isDefaultState(state: PcdState): boolean {
  const initial = createDefaultState();
  return (
    state.mode === initial.mode &&
    state.done.length === 0 &&
    FIELDS.every((field) => state[field] === initial[field])
  );
}

/**
 * The only way to change the geometry. Every change drops the done marks, because
 * a moved hole must never look drilled.
 */
export function changeGeometry(
  state: PcdState,
  change: Partial<Pick<PcdState, 'mode' | Field>>,
): PcdState {
  const next = { ...state, ...change };
  const same = next.mode === state.mode && FIELDS.every((field) => next[field] === state[field]);
  return same ? state : { ...next, done: [] };
}

export function toggleDone(state: PcdState, index: number): PcdState {
  const done = state.done.includes(index)
    ? state.done.filter((other) => other !== index)
    : [...state.done, index].sort((a, b) => a - b);
  return { ...state, done };
}

/** The span means nothing on a full circle, so it is neither shown nor checked there. */
export function fieldsOf(mode: PcdMode): Field[] {
  return FIELDS.filter((field) => mode === 'arc' || field !== 'spanDeg');
}

/** Flips the sign as text. A lone zero becomes "-", ready for the digits that follow. */
export function flipSign(text: string): string {
  return text === '0' ? '-' : toggleSign(text);
}

/** Turns an angle field by a keypad step; unusable text counts as 0. */
export function stepAngle(field: Field, text: string, stepDeg: number): string {
  const value = (parseNumber(text) ?? 0) + stepDeg;
  if (field !== 'spanDeg') return String(normalizeAngle(value));
  const clamped = Math.min(FULL_CIRCLE_DEG, Math.max(MIN_STEPPED_SPAN_DEG, value));
  return String(Math.round(clamped * 1000) / 1000);
}

/** Missing or invalid text goes in as NaN; the solver then names the fields. */
export function solveState(state: PcdState): PcdResult {
  const value = (field: Field) => parseNumber(state[field]) ?? Number.NaN;
  return solvePcd({
    diameterMm: value('diameterMm'),
    count: value('count'),
    startAngleDeg: value('startAngleDeg'),
    centerXMm: value('centerXMm'),
    centerYMm: value('centerYMm'),
    spanDeg: state.mode === 'arc' ? value('spanDeg') : FULL_CIRCLE_DEG,
  });
}

export interface Message {
  tone: Tone;
  text: string;
}

const LIMITS = {
  INVALID_DIAMETER: 'Priemer musí byť väčší ako 0.',
  INVALID_COUNT: 'Počet dier musí byť celé číslo od 3 do 24.',
  INVALID_SPAN: 'Rozsah oblúka musí byť väčší ako 0° a najviac 360°.',
};

/** What to tell the user, and which fields hold a wrong (not just missing) value. */
export function assess(
  state: PcdState,
  result: PcdResult,
): { messages: Message[]; invalid: Field[] } {
  if (result.ok) {
    const spanDeg = state.mode === 'arc' ? (parseNumber(state.spanDeg) ?? 0) : 0;
    const messages: Message[] = [];
    if (spanDeg === FULL_CIRCLE_DEG) {
      messages.push({ tone: 'info', text: 'Rozsah 360° sa počíta ako plný kruh.' });
    } else if (spanDeg > FULL_CIRCLE_DEG - CLOSE_ENDS_DEG) {
      messages.push({
        tone: 'warning',
        text: 'Krajné diery sú veľmi blízko pri sebe, skontrolujte rozsah oblúka.',
      });
    }
    return { messages, invalid: [] };
  }

  const { code, fields } = result.error;
  if (code !== 'NON_FINITE_INPUT') {
    return { messages: [{ tone: 'danger', text: LIMITS[code] }], invalid: fields };
  }
  if (fields.length === 0) {
    return { messages: [{ tone: 'danger', text: 'Hodnoty sú príliš veľké na výpočet.' }], invalid: [] };
  }

  const unusable = fieldsOf(state.mode).filter((field) => fields.includes(field));
  const missing = unusable.filter((field) => isUnfinished(state[field]));
  const invalid = unusable.filter((field) => !isUnfinished(state[field]));
  const names = (list: Field[]) => list.map((field) => FIELD_NAMES[field]).join(', ');
  const messages: Message[] = [];
  if (invalid.length > 0) {
    messages.push({ tone: 'danger', text: `Neplatná hodnota: ${names(invalid)}.` });
  }
  if (missing.length > 0) messages.push({ tone: 'info', text: `Zadajte: ${names(missing)}.` });
  return { messages, invalid };
}

/** Keeps indices of existing holes, once each. Data from before the marks has none. */
function parseDone(value: unknown, state: PcdState): number[] {
  const result = solveState(state);
  if (!Array.isArray(value) || !result.ok) return [];
  return result.holes.map((_, index) => index).filter((index) => value.includes(index));
}

/**
 * Stored data is untrusted: an unexpected mode or input rejects the whole value.
 * Bad done marks are only dropped, so they never cost the user the inputs.
 */
export function parseStored(value: unknown): PcdState | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (record.mode !== 'circle' && record.mode !== 'arc') return undefined;
  const state: PcdState = { ...createDefaultState(), mode: record.mode };
  for (const field of FIELDS) {
    const text = record[field];
    // Unfinished or invalid text is kept: the UI marks it, the user can fix it.
    if (typeof text !== 'string' || text.length > MAX_STORED_LENGTH) return undefined;
    state[field] = text;
  }
  return { ...state, done: parseDone(record.done, state) };
}
