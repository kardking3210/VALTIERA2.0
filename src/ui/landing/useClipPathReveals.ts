import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Cinematic CSS clip-path reveals for the VALTIÉRA landing page:
 * - [data-clip="circle"]     : expanding circular aperture (hero emblem)
 * - [data-clip="diagonal"]   : diagonal geometric curtain (post-hero & philosophy)
 * - [data-clip="polygon"]    : angular polygon expansion (quant model cards & blueprints)
 * - [data-clip="fullscreen"] : full-width cinematic aperture (terminal & closing CTA)
 *
 * Uses GPU-composited clip-path only (zero layout shifts) and respects prefers-reduced-motion.
 */
export function useClipPathReveals() {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      // A. Circular hero emblem reveal
      document.querySelectorAll<HTMLElement>('[data-clip="circle"]').forEach(el => {
        gsap.fromTo(
          el,
          { clipPath: 'circle(6% at 50% 50%)', opacity: 0.25 },
          {
            clipPath: 'circle(85% at 50% 50%)',
            opacity: 1,
            duration: 1.25,
            delay: 0.25,
            ease: 'power3.out',
            clearProps: 'clipPath,opacity',
          }
        );
      });

      // B. Diagonal geometric curtain reveal (scroll-scrubbed)
      document.querySelectorAll<HTMLElement>('[data-clip="diagonal"]').forEach(el => {
        gsap.fromTo(
          el,
          { clipPath: 'polygon(0% 0%, 16% 0%, 0% 100%, 0% 100%)' },
          {
            clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              end: 'top 42%',
              scrub: 0.6,
              invalidateOnRefresh: true,
            },
          }
        );
      });

      // C. Polygon mask reveal for blueprint cards & mathematical constructions
      document.querySelectorAll<HTMLElement>('[data-clip="polygon"]').forEach(el => {
        gsap.fromTo(
          el,
          { clipPath: 'polygon(50% 0%, 64% 50%, 50% 100%, 36% 50%)' },
          {
            clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)',
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 92%',
              end: 'top 48%',
              scrub: 0.55,
              invalidateOnRefresh: true,
            },
          }
        );
      });

      // D. Full-screen / full-section aperture transition
      document.querySelectorAll<HTMLElement>('[data-clip="fullscreen"]').forEach(el => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(12% 7% 12% 7% round 4px)' },
          {
            clipPath: 'inset(0% 0% 0% 0% round 0px)',
            ease: 'power2.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 94%',
              end: 'top 36%',
              scrub: 0.7,
              invalidateOnRefresh: true,
            },
          }
        );
      });
    });

    return () => ctx.revert();
  }, []);
}
