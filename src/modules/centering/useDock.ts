import { useEffect, useEffectEvent, useState, type RefObject } from 'react';

/** Where the keypad is docked over the page; the same limits as in centering.css. */
const DOCKED = '(max-width: 899px) and (min-height: 560px)';
/** Top bar plus the compact result, in CSS pixels. */
const TOP_PX = 104;
/** Scrolling down by less than this is not yet a move to the dial. */
const SCROLL_PX = 24;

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

/**
 * Folds the open keypad when the user scrolls on to the dial and both do not fit.
 * Measured from where the keypad was opened, so it also works when a tap in a field
 * opened it with the dial already close, and typing alone never folds it.
 */
export function useFoldForDial(
  stage: RefObject<HTMLElement | null>,
  folded: boolean,
  onFold: () => void,
): void {
  const fold = useEffectEvent(onFold);
  useEffect(() => {
    if (folded) return;
    let from = window.scrollY;
    const onScroll = () => {
      from = Math.min(from, window.scrollY);
      const dial = stage.current?.getBoundingClientRect();
      if (!dial || window.scrollY - from < SCROLL_PX || !window.matchMedia(DOCKED).matches) return;
      // Counts from the middle of the screen, so a glimpse of the dial is not enough.
      if (dial.top > window.innerHeight / 2) return;
      const keypad = document.querySelector('.ctr-keypad')?.getBoundingClientRect().height ?? 0;
      if (window.innerHeight - TOP_PX - keypad < dial.height) fold();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [stage, folded]);
}
