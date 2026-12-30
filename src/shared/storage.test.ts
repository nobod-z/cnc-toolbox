import { describe, expect, it } from 'vitest';
import { readStored, writeStored } from './storage';

const KEY = 'cnc-helper.sample.v1';

type Unit = 'mm' | 'inch';

function parseUnit(value: unknown): Unit | undefined {
  return value === 'mm' || value === 'inch' ? value : undefined;
}

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  });
}

const blockedStorage = () => {
  throw new Error('SecurityError');
};

describe('storage', () => {
  it('round-trips a valid value', () => {
    const storage = fakeStorage();
    expect(writeStored(KEY, 'inch', storage)).toBe(true);
    expect(readStored(KEY, parseUnit, 'mm', storage)).toBe('inch');
  });

  it.each([
    ['missing', undefined],
    ['invalid JSON', '{oops'],
    ['unknown value', '"yard"'],
    ['wrong type', '{"unit":"inch"}'],
    ['JSON null', 'null'],
  ])('falls back when the value is %s', (_name, raw) => {
    const storage = fakeStorage(raw === undefined ? {} : { [KEY]: raw });
    expect(readStored(KEY, parseUnit, 'mm', storage)).toBe('mm');
  });

  it('survives blocked storage', () => {
    expect(readStored(KEY, parseUnit, 'mm', blockedStorage)).toBe('mm');
    expect(writeStored(KEY, 'inch', blockedStorage)).toBe(false);
  });
});
