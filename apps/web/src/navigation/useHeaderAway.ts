import { type RefObject, useEffect } from 'react';

import { isAPopupOpen } from '#lib/openPopups';

const ALWAYS_SHOWN_ABOVE = 80;
const TURN = 8;

export function useHeaderAway(header: RefObject<HTMLElement | null>, pathname: string) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new page starts with its header shown
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const show = () => element.removeAttribute('data-away');
    const top = () => {
      const end = document.documentElement.scrollHeight - window.innerHeight;
      return Math.min(Math.max(window.scrollY, 0), Math.max(end, 0));
    };
    let turnedAt = top();
    const onScroll = () => {
      const now = top();
      const inUse = element.querySelector(':focus-visible') !== null || isAPopupOpen();
      if (now < ALWAYS_SHOWN_ABOVE || inUse) {
        show();
        turnedAt = now;
      } else if (now > turnedAt + TURN) {
        element.setAttribute('data-away', '');
        turnedAt = now;
      } else if (now < turnedAt - TURN) {
        show();
        turnedAt = now;
      }
    };
    show();
    window.addEventListener('scroll', onScroll, { passive: true });
    element.addEventListener('focusin', show);
    return () => {
      window.removeEventListener('scroll', onScroll);
      element.removeEventListener('focusin', show);
    };
  }, [header, pathname]);
}
