import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHoldTimer } from './hold';

describe('createHoldTimer', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('completes only after the full 2000 ms, exactly once', () => {
    const done = vi.fn();
    createHoldTimer(2000).start(done);
    vi.advanceTimersByTime(1999);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('does not complete after an early release and leaves no timer behind', () => {
    const done = vi.fn();
    const hold = createHoldTimer(2000);
    hold.start(done);
    vi.advanceTimersByTime(1500);
    expect(hold.cancel()).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(5000);
    expect(done).not.toHaveBeenCalled();
  });

  it('starts from zero again after a cancel', () => {
    const done = vi.fn();
    const hold = createHoldTimer(2000);
    hold.start(done);
    vi.advanceTimersByTime(1500);
    hold.cancel();
    hold.start(done);
    vi.advanceTimersByTime(1500);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('is not restarted by a second start, such as key repeat', () => {
    const done = vi.fn();
    const hold = createHoldTimer(2000);
    hold.start(done);
    vi.advanceTimersByTime(1900);
    hold.start(done);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(100);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('reports nothing to cancel when idle or already completed', () => {
    const hold = createHoldTimer(2000);
    expect(hold.cancel()).toBe(false);
    hold.start(() => {});
    vi.advanceTimersByTime(2000);
    expect(hold.cancel()).toBe(false);
  });
});
