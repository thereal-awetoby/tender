'use client';

import { useEffect } from 'react';

/**
 * Fades sections in as they scroll into view. Content is visible without JavaScript and for
 * anyone who asks for reduced motion; only what starts below the fold is hidden, so nothing
 * on screen blinks when this runs.
 */
export default function Reveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('.reveal'))) {
      if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('in');
      else io.observe(el);
    }
    document.documentElement.classList.add('motion');
    return () => {
      io.disconnect();
      document.documentElement.classList.remove('motion');
    };
  }, []);
  return null;
}
