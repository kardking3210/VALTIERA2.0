import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export type BlueprintKind = 'stochastic' | 'sabr' | 'hmm' | 'ml';

type Props = {
  kind: BlueprintKind;
  code: string;
  label: string;
};

/**
 * Purely geometric, architectural blueprint constructions (no financial charts or data graphs).
 * Reveals progressively on scroll: grid -> technical outlines -> geometric construction -> labels.
 */
export default function BlueprintReveal({ kind, code, label }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const gridLines = el.querySelectorAll('.bp-grid-line');
      const strokes = el.querySelectorAll('.bp-draw');
      const labels = el.querySelectorAll('.bp-label');

      gsap.set(gridLines, { opacity: 0 });
      gsap.set(strokes, { strokeDasharray: 420, strokeDashoffset: 420 });
      gsap.set(labels, { opacity: 0, y: 6 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top 84%',
          once: true,
        },
      });

      tl.to(gridLines, { opacity: 1, duration: 0.45, stagger: 0.03, ease: 'power2.out' })
        .to(strokes, { strokeDashoffset: 0, duration: 1.05, stagger: 0.08, ease: 'power3.out' }, '-=0.25')
        .to(labels, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: 'power2.out' }, '-=0.55');
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="bp-frame" aria-hidden="true">
      <div className="bp-header">
        <span className="bp-label">{code}</span>
        <span className="bp-label">{label}</span>
      </div>

      <svg viewBox="0 0 320 180" className="bp-svg" fill="none">
        {/* Fine architectural drafting grid */}
        <g className="bp-grid">
          <line className="bp-grid-line" x1="20" y1="30" x2="300" y2="30" />
          <line className="bp-grid-line" x1="20" y1="90" x2="300" y2="90" />
          <line className="bp-grid-line" x1="20" y1="150" x2="300" y2="150" />
          <line className="bp-grid-line" x1="80" y1="15" x2="80" y2="165" />
          <line className="bp-grid-line" x1="160" y1="15" x2="160" y2="165" />
          <line className="bp-grid-line" x1="240" y1="15" x2="240" y2="165" />
        </g>

        {/* Crosshair registration marks */}
        <path className="bp-draw bp-axis" d="M16 90H304M160 12V168" />

        {kind === 'stochastic' && (
          <g>
            {/* Concentric phase-space rings & coupled tangent vector */}
            <circle className="bp-draw bp-primary" cx="160" cy="90" r="56" />
            <ellipse className="bp-draw bp-secondary" cx="160" cy="90" rx="86" ry="34" transform="rotate(-18 160 90)" />
            <line className="bp-draw bp-accent" x1="94" y1="128" x2="226" y2="52" />
            <circle cx="160" cy="90" r="3" fill="#8060E8" />
          </g>
        )}

        {kind === 'sabr' && (
          <g>
            {/* Hyperbolic asymptotic conic construction & tangent planes */}
            <path className="bp-draw bp-primary" d="M48 44 Q160 156 272 44" />
            <path className="bp-draw bp-secondary" d="M62 142 L160 32 L258 142" />
            <line className="bp-draw bp-accent" x1="108" y1="90" x2="212" y2="90" />
            <circle cx="160" cy="100" r="3" fill="#8060E8" />
          </g>
        )}

        {kind === 'hmm' && (
          <g>
            {/* Two-state Markov transition topology */}
            <circle className="bp-draw bp-primary" cx="100" cy="90" r="26" />
            <circle className="bp-draw bp-accent" cx="220" cy="90" r="26" />
            <path className="bp-draw bp-secondary" d="M124 76 Q160 44 196 76" />
            <path className="bp-draw bp-secondary" d="M196 104 Q160 136 124 104" />
            <path className="bp-draw bp-secondary" d="M84 68 C68 38, 114 38, 102 64" />
            <path className="bp-draw bp-secondary" d="M218 64 C206 38, 252 38, 236 68" />
            <text x="94" y="94" className="bp-svg-text bp-label">S₀</text>
            <text x="214" y="94" className="bp-svg-text bp-label">S₁</text>
          </g>
        )}

        {kind === 'ml' && (
          <g>
            {/* Orthogonal feature-space hyperplane & residual projection lattice */}
            <polygon className="bp-draw bp-secondary" points="70,132 136,42 250,48 184,138" />
            <line className="bp-draw bp-primary" x1="50" y1="120" x2="270" y2="60" />
            <line className="bp-draw bp-accent" x1="160" y1="30" x2="160" y2="150" />
            <circle cx="160" cy="90" r="3" fill="#8060E8" />
          </g>
        )}
      </svg>
    </div>
  );
}
