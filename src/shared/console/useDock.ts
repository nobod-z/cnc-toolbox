import { useEffect, useEffectEvent, useState, useSyncExternalStore, type RefObject } from 'react';

/** Where the keypad is shown on demand; the same limit as in console.css. */
const PHONE = '(max-width: 899px)';
/** Top bar plus the compact result, in CSS pixels. */
const TOP_PX = 104;
/** Pointer travel up to which a press outside still counts as a tap. */
const TAP_PX = 10;
/** The page keeps its room until the slide-out has ended and the tap has landed. */
const CLOSE_MS = 200;
/** Room between the revealed field and the keypad. */
const GAP_PX = 8;

/** True while the element is scrolled out above the visible area, on phones only. */
export function useScrolledAway(root: RefObject<HTMLElement | null>, selector: string): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const target = root.current?.querySelector(selector);
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setAway(!entry!.isIntersecting && entry!.boundingClientRect.top < TOP_PX),
      { rootMargin: '-56px 0px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [root, selector]);
  return away;
}

function subscribePhone(onChange: () => void): () => void {
  const query = window.matchMedia?.(PHONE);
  query?.addEventListener?.('change', onChange);
  return () => query?.removeEventListener?.('change', onChange);
}

const isPhone = () => window.matchMedia?.(PHONE).matches ?? false;

const focusedCell = () => {
  const element = document.activeElement;
  return element instanceof HTMLElement && element.hasAttribute('data-cell') ? element : null;
};

/** Escape closes an open menu or legend first. */
function popoverOpen(): boolean {
  try {
    return document.querySelector(':popover-open') !== null;
  } catch {
    return false;
  }
}

/** Scrolls the page only as far as needed to lift the field above the keypad. */
function reveal(field: HTMLElement): void {
  const keypad = document.querySelector<HTMLElement>('.ctr-keypad');
  if (!keypad) return;
  // offsetHeight ignores the slide, which may still be running.
  const covered =
    field.getBoundingClientRect().bottom + GAP_PX - (window.innerHeight - keypad.offsetHeight);
  if (covered > 0) window.scrollBy(0, covered);
}

/**
 * Whether the keypad is on screen. Desktop: always. Phones: only after a tap in a
 * field, until Hotovo, its close button, a tap elsewhere or Escape.
 */
export function useKeypad(onClose: () => void) {
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const [shown, setShown] = useState(false);
  const [closing, setClosing] = useState(false);
  /** Counts the taps in fields, so that each one reveals its field. */
  const [taps, setTaps] = useState(0);

  const show = () => {
    setShown(true);
    setClosing(false);
    setTaps((count) => count + 1);
  };

  const close = () => {
    setShown(false);
    setClosing(true);
    focusedCell()?.blur();
    onClose();
  };

  // A narrowed window keeps the keypad only for a field that is being edited.
  const resize = useEffectEvent(() => setShown(phone && focusedCell() !== null));
  useEffect(() => resize(), [phone]);

  useEffect(() => {
    const field = focusedCell();
    if (phone && field) reveal(field);
  }, [phone, taps]);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => setClosing(false), CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing]);

  const dismiss = useEffectEvent(close);
  useEffect(() => {
    if (!phone || !shown) return;
    let press: { id: number; x: number; y: number } | null = null;
    const onDown = (event: PointerEvent) => {
      const inside = (event.target as Element).closest('.ctr-keypad, .ctr-cell');
      press = inside ? null : { id: event.pointerId, x: event.clientX, y: event.clientY };
    };
    // A swipe that scrolls the page ends in pointercancel and closes nothing.
    // Pointer events, because a tap on a dial handle sends no click.
    const onUp = (event: PointerEvent) => {
      if (press?.id === event.pointerId) {
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < TAP_PX) dismiss();
      }
      press = null;
    };
    const onCancel = () => (press = null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !popoverOpen()) dismiss();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onCancel, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointerup', onUp, true);
      document.removeEventListener('pointercancel', onCancel, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [phone, shown]);

  return {
    phone,
    open: !phone || shown,
    /** The page needs room below so that its end can scroll above the keypad. */
    room: phone && (shown || closing),
    show,
    close,
  };
}
