// @vitest-environment happy-dom
import { act, createElement, Fragment } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Keypad } from './Keypad';
import { useKeypad } from './useDock';

let root: Root;
let phone: boolean;
const listeners = new Set<() => void>();
const onClose = vi.fn();

function Harness() {
  const keypad = useKeypad(onClose);
  return createElement(
    Fragment,
    null,
    createElement(
      'div',
      { className: 'ctr-cell' },
      createElement('input', { 'data-cell': 'a', onFocus: keypad.show, onClick: keypad.show }),
    ),
    createElement('p', { id: 'outside', 'data-room': keypad.room || undefined }, 'text'),
    createElement(Keypad, {
      title: 'Pole',
      open: keypad.open,
      onClose: keypad.close,
      signDisabled: false,
      stepDisabled: false,
      onKey: () => {},
      onSign: () => {},
      onErase: () => {},
      onStep: () => {},
      nextLabel: 'Ďalej',
      onNext: () => {},
    }),
  );
}

const find = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const keypad = () => find('.ctr-keypad');
const isOpen = () => keypad().hasAttribute('data-open') && !keypad().hasAttribute('inert');
const hasRoom = () => find('#outside').hasAttribute('data-room');
const input = () => find<HTMLInputElement>('input');
const openByTap = () => act(() => input().focus());
const pointer = (selector: string, type: string, x = 0, y = 0) =>
  act(
    () =>
      void find(selector).dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y }),
      ),
  );
const tapOn = (selector: string) => {
  pointer(selector, 'pointerdown');
  pointer(selector, 'pointerup', 3, 3);
};
const escape = () =>
  act(() => void document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
const resize = (toPhone: boolean) =>
  act(() => {
    phone = toPhone;
    listeners.forEach((listener) => listener());
  });

function mount(asPhone: boolean) {
  phone = asPhone;
  const container = document.createElement('div');
  document.body.replaceChildren(container);
  root = createRoot(container);
  act(() => root.render(createElement(Harness)));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return phone;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  }));
  onClose.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  listeners.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useKeypad on a phone', () => {
  it('starts closed, inert and without room below the page', () => {
    mount(true);
    expect(isOpen()).toBe(false);
    expect(keypad().hasAttribute('inert')).toBe(true);
    expect(hasRoom()).toBe(false);
  });

  it('opens for a field and stays open for taps in the field and the keypad', () => {
    mount(true);
    openByTap();
    expect(isOpen()).toBe(true);
    expect(hasRoom()).toBe(true);
    tapOn('input');
    tapOn('.ctr-keys button');
    tapOn('#ctr-keypad-title');
    expect(isOpen()).toBe(true);
  });

  it.each<[string, () => void]>([
    ['a tap elsewhere', () => tapOn('#outside')],
    ['Escape', escape],
    ['its close button', () => act(() => find('.ctr-keypad-bar button').click())],
  ])('closes by %s, blurs the field and keeps the room until it slid out', (_name, close) => {
    mount(true);
    openByTap();
    close();
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(document.body);
    expect(onClose).toHaveBeenCalledOnce();
    expect(hasRoom()).toBe(true);
    act(() => void vi.advanceTimersByTime(200));
    expect(hasRoom()).toBe(false);
  });

  it('stays open through a swipe, cancelled or long', () => {
    mount(true);
    openByTap();
    pointer('#outside', 'pointerdown');
    pointer('#outside', 'pointercancel');
    pointer('#outside', 'pointerup');
    pointer('#outside', 'pointerdown');
    pointer('#outside', 'pointerup', 0, 40);
    expect(isOpen()).toBe(true);
  });

  it('scrolls a covered field above the keypad', () => {
    mount(true);
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {});
    Object.defineProperty(window, 'innerHeight', { value: 600, configurable: true });
    Object.defineProperty(keypad(), 'offsetHeight', { value: 232 });
    vi.spyOn(input(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 400, 100, 48));
    openByTap();
    expect(scrollBy).toHaveBeenCalledWith(0, 88);
  });
});

describe('useKeypad and the window width', () => {
  it('is always open on a desktop and ignores Escape there', () => {
    mount(false);
    expect(isOpen()).toBe(true);
    expect(hasRoom()).toBe(false);
    escape();
    tapOn('#outside');
    expect(isOpen()).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when narrowed, unless a field is being edited', () => {
    mount(false);
    resize(true);
    expect(isOpen()).toBe(false);
    resize(false);
    expect(isOpen()).toBe(true);
    act(() => input().focus());
    resize(true);
    expect(isOpen()).toBe(true);
  });

  it('leaves nothing behind when widened', () => {
    mount(true);
    openByTap();
    resize(false);
    expect(isOpen()).toBe(true);
    expect(hasRoom()).toBe(false);
  });
});
