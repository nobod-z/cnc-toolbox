import { useEffect, useRef, useState, type RefObject } from 'react';

/** Below this width the keypad is docked; the same limit as in centering.css. */
const PHONE = '(max-width: 899px)';
/** Top bar plus the compact result, in CSS pixels. */
const TOP_PX = 104;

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

/** Calls onFold when the dial comes into view on a phone too short for dial and open keypad. */
export function useFoldForDial(stage: RefObject<HTMLElement | null>, onFold: () => void): void {
  const fold = useRef(onFold);
  useEffect(() => {
    const target = stage.current;
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting || !window.matchMedia(PHONE).matches) return;
        const keypad = document.querySelector('.ctr-keypad')?.getBoundingClientRect().height ?? 0;
        if (window.innerHeight - TOP_PX - keypad < entry!.boundingClientRect.height) fold.current();
      },
      // Counts from the middle of the screen, so a glimpse of the dial is not enough.
      { rootMargin: '0px 0px -50% 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [stage]);
}
