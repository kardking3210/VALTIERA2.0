import { useEffect } from 'react';

/**
 * Elastic, spring-based scroll response ("jelly scroll") for the landing page.
 * - Uses a damped spring oscillator driven by scroll velocity, sleeping when idle.
 * - Staggers response between text ([data-jelly="text"]) and visual ([data-jelly="visual"]) elements.
 * - Adds controlled viewport-relative parallax on [data-jelly-parallax] layers.
 * - Supports touch scrolling with a simplified, lighter motion mode on mobile/low-power devices.
 * - Respects prefers-reduced-motion and never blocks or hijacks native scrolling.
 */
export function useJellyScroll() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const isLowPowerOrMobile =
      window.innerWidth < 768 ||
      (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4) ||
      Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

    let lastY = window.scrollY;
    let springPos = 0;
    let springVel = 0;
    let rafId = 0;
    let running = false;

    const stiffness = isLowPowerOrMobile ? 0.12 : 0.14;
    const damping = isLowPowerOrMobile ? 0.72 : 0.78;
    const maxImpulse = isLowPowerOrMobile ? 0.65 : 1.15;

    const applyTransforms = () => {
      const jellyEls = document.querySelectorAll<HTMLElement>('[data-jelly]');
      const settled = Math.abs(springPos) < 0.0015 && Math.abs(springVel) < 0.0015;

      jellyEls.forEach((el, idx) => {
        const role = el.getAttribute('data-jelly');
        if (settled) {
          if (el.style.transform) el.style.transform = '';
          return;
        }

        const isVisual = role === 'visual';
        const stagger = 1 + (idx % 3) * 0.14;
        const amplitude = isLowPowerOrMobile ? 2.4 : isVisual ? 6.2 : 3.6;
        const yShift = (springPos * amplitude * stagger).toFixed(2);

        if (isLowPowerOrMobile) {
          el.style.transform = `translate3d(0, ${yShift}px, 0)`;
        } else {
          const skewMax = isVisual ? 0.58 : 0.28;
          const skew = (springPos * skewMax).toFixed(3);
          el.style.transform = `translate3d(0, ${yShift}px, 0) skewY(${skew}deg)`;
        }
      });

      if (!isLowPowerOrMobile) {
        const vh = window.innerHeight || 1;
        const parallaxEls = document.querySelectorAll<HTMLElement>('[data-jelly-parallax]');
        parallaxEls.forEach(el => {
          const depth = Number(el.getAttribute('data-jelly-parallax') || '0.05');
          const rect = el.getBoundingClientRect();
          const centerOffset = rect.top + rect.height * 0.5 - vh * 0.5;
          const shift = Math.max(-28, Math.min(28, -centerOffset * depth));
          el.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
        });
      }

      return settled;
    };

    const tick = () => {
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;

      const impulse = Math.max(-maxImpulse, Math.min(maxImpulse, delta * 0.026));
      const force = (impulse - springPos) * stiffness;
      springVel = (springVel + force) * damping;
      springPos += springVel;

      const settled = applyTransforms();

      if (settled && Math.abs(delta) < 0.1) {
        running = false;
        rafId = 0;
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    // Initial parallax placement on desktop
    if (!isLowPowerOrMobile) {
      applyTransforms();
    }

    window.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake, { passive: true });

    return () => {
      window.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      if (rafId) cancelAnimationFrame(rafId);
      document.querySelectorAll<HTMLElement>('[data-jelly], [data-jelly-parallax]').forEach(el => {
        el.style.transform = '';
      });
    };
  }, []);
}
