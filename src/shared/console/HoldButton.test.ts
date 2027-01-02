// @vitest-environment happy-dom
import { act, createElement, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldButton } from './HoldButton';

/** Any React warning, such as a state update after unmount, goes through console.error. */
const consoleError = vi.spyOn(console, 'error');

let root: Root;
let onConfirm: ReturnType<typeof vi.fn<() => void>>;

function button(): HTMLButtonElement {
  const element = document.querySelector('button');
  if (!element) throw new Error('Hold button is not rendered');
  return element;
}

function press(type: 'keydown' | 'keyup'): void {
  act(() => void button().dispatchEvent(new KeyboardEvent(type, { key: 'Enter', bubbles: true })));
}

function wait(ms: number): void {
  act(() => void vi.advanceTimersByTime(ms));
}

describe('HoldButton', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    consoleError.mockClear();
    onConfirm = vi.fn<() => void>();
    const container = document.createElement('div');
    document.body.replaceChildren(container);
    root = createRoot(container);
    act(() =>
      root.render(
        createElement(
          StrictMode,
          null,
          createElement(HoldButton, {
            label: 'Vymazať',
            hint: 'Podržte 2 s pre vymazanie',
            doneMessage: 'Merania sú vymazané',
            disabled: false,
            onConfirm,
          }),
        ),
      ),
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('confirms once after a full hold', () => {
    press('keydown');
    wait(1999);
    expect(onConfirm).not.toHaveBeenCalled();
    wait(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('clears the timer and never confirms when unmounted mid-hold', () => {
    press('keydown');
    wait(1500);
    // Proves that a hold is really running at the moment of unmounting.
    expect(button().dataset.holding).toBe('true');
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
    wait(10_000);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('leaves no hint timer behind when unmounted after an early release', () => {
    press('keydown');
    wait(500);
    press('keyup');
    expect(document.body.textContent).toContain('Podržte 2 s pre vymazanie');

    act(() => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
    wait(10_000);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
  });
});
