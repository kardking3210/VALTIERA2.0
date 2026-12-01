import { useEffect } from 'react';

/**
 * Subtle spring-based scroll inertia ("jelly scroll") on elements with [data-jelly].
 * Preserves readability by clamping deformation to micro-offsets and disables on
 * reduced-motion or mobile viewports.
 */
export function useJellyScroll() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || window.innerWidth < 768) return;

    let lastY = window.scrollY;
    let velocity = 0;
    let currentSkew = 0;
    let rafId = 0;

    const update = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;

      // Target spring velocity clamped gently
      const target = Math.max(-1.1, Math.min(1.1, delta * 0.028));
      velocity += (target - velocity) * 0.16;
      currentSkew += (velocity - currentSkew) * 0.14;

      const elements = document.querySelectorAll<HTMLElement>('[data-jelly]');
      if (Math.abs(currentSkew) > 0.002) {
        elements.forEach((el, idx) => {
          const factor = 1 + (idx % 3) * 0.12;
          const yShift = (currentSkew * 4.5 * factor).toFixed(2);
          const skew = (currentSkew * 0.55).toFixed(3);
          el.style.transform = `translate3d(0, ${yShift}px, 0) skewY(${skew}deg)`;
        });
      } else {
        elements.forEach(el => {
          if (el.style.transform) el.style.transform = '';
        });
      }

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(rafId);
      document.querySelectorAll<HTMLElement>('[data-jelly]').forEach(el => {
        el.style.transform = '';
      });
    };
  }, []);
}
