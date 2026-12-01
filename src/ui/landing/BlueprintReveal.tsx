import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export type BlueprintKind =
  | 'hero-transition'
  | 'stochastic'
  | 'sabr'
  | 'hmm'
  | 'ml'
  | 'philosophy';

type Props = {
  kind: BlueprintKind;
  code: string;
  label: string;
  className?: string;
};

/**
 * Purely geometric, architectural blueprint constructions (no financial charts or data graphs).
 * Synchronised with scroll progress:
 *   empty dark canvas -> drafting grid -> construction guides -> geometric outlines -> annotations.
 */
export default function BlueprintReveal({ kind, code, label, className = '' }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const gridLines = el.querySelectorAll<SVGElement>('.bp-grid-line');
      const guides = el.querySelectorAll<SVGElement>('.bp-axis, .bp-guide');
      const structures = el.querySelectorAll<SVGElement>('.bp-secondary, .bp-primary, .bp-accent');
      const nodes = el.querySelectorAll<SVGElement>('.bp-node');
      const labels = el.querySelectorAll<HTMLElement | SVGElement>('.bp-label');

      const prepareStroke = (node: SVGElement) => {
        const geom = node as unknown as SVGGeometryElement;
        let len = 420;
        try {
          if (typeof geom.getTotalLength === 'function') {
            const measured = geom.getTotalLength();
            if (Number.isFinite(measured) && measured > 0) {
              len = Math.ceil(measured) + 2;
            }
          }
        } catch {
          len = 420;
        }
        gsap.set(node, { strokeDasharray: len, strokeDashoffset: len });
      };

      guides.forEach(prepareStroke);
      structures.forEach(prepareStroke);

      gsap.set(gridLines, { opacity: 0 });
      gsap.set(nodes, { opacity: 0, scale: 0.3, transformOrigin: 'center center' });
      gsap.set(labels, { opacity: 0, y: 6 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top 84%',
          end: 'center 38%',
          scrub: 0.5,
          invalidateOnRefresh: true,
          onUpdate: self => {
            if (progressRef.current) {
              const pct = Math.round(self.progress * 100);
              progressRef.current.textContent = `${String(pct).padStart(3, '0')}%`;
            }
          },
        },
      });

      tl.to(gridLines, { opacity: 1, duration: 0.22, stagger: 0.02, ease: 'none' }, 0)
        .to(guides, { strokeDashoffset: 0, duration: 0.35, stagger: 0.03, ease: 'power1.inOut' }, 0.1)
        .to(structures, { strokeDashoffset: 0, duration: 0.52, stagger: 0.05, ease: 'power2.out' }, 0.3)
        .to(nodes, { opacity: 1, scale: 1, duration: 0.18, stagger: 0.03, ease: 'back.out(1.6)' }, 0.72)
        .to(labels, { opacity: 1, y: 0, duration: 0.22, stagger: 0.03, ease: 'power2.out' }, 0.76);
    }, el);

    return () => ctx.revert();
  }, [kind]);

  const viewBox =
    kind === 'hero-transition'
      ? '0 0 640 200'
      : kind === 'philosophy'
        ? '0 0 420 230'
        : '0 0 320 180';

  return (
    <div ref={rootRef} className={`bp-frame ${className}`.trim()} aria-hidden="true">
      <div className="bp-header">
        <span className="bp-label">{code}</span>
        <span className="bp-header-right">
          <span className="bp-label">{label}</span>
          <span ref={progressRef} className="bp-progress">100%</span>
        </span>
      </div>

      <svg viewBox={viewBox} className="bp-svg" fill="none">
        {kind === 'hero-transition' && (
          <g>
            {/* Fine architectural drafting grid */}
            <g className="bp-grid">
              <line className="bp-grid-line" x1="24" y1="40" x2="616" y2="40" />
              <line className="bp-grid-line" x1="24" y1="100" x2="616" y2="100" />
              <line className="bp-grid-line" x1="24" y1="160" x2="616" y2="160" />
              <line className="bp-grid-line" x1="120" y1="16" x2="120" y2="184" />
              <line className="bp-grid-line" x1="220" y1="16" x2="220" y2="184" />
              <line className="bp-grid-line" x1="320" y1="16" x2="320" y2="184" />
              <line className="bp-grid-line" x1="420" y1="16" x2="420" y2="184" />
              <line className="bp-grid-line" x1="520" y1="16" x2="520" y2="184" />
            </g>

            {/* Precision axes & measurement dimension guides */}
            <path className="bp-axis" d="M20 100H620M320 12V188" />
            <path className="bp-guide" d="M196 36H444M196 164H444" />
            <path className="bp-guide" d="M196 32V40M444 32V40M196 160V168M444 160V168" />

            {/* Concentric construction circles & tangent rays */}
            <circle className="bp-secondary" cx="320" cy="100" r="76" />
            <circle className="bp-secondary" cx="320" cy="100" r="46" />
            <line className="bp-guide" x1="230" y1="160" x2="410" y2="40" />
            <line className="bp-guide" x1="230" y1="40" x2="410" y2="160" />

            {/* VALTIÉRA V geometric construction emerging from axes */}
            <path className="bp-primary" d="M252 46 L320 162 L388 46" />
            <path className="bp-accent" d="M274 46 L320 126 L366 46" />

            {/* Registration vertices */}
            <circle className="bp-node" cx="252" cy="46" r="2.8" fill="#8060E8" />
            <circle className="bp-node" cx="388" cy="46" r="2.8" fill="#8060E8" />
            <circle className="bp-node" cx="320" cy="162" r="3.2" fill="#8060E8" />
            <circle className="bp-node" cx="320" cy="100" r="2.5" fill="#C5C6D0" />

            {/* Technical annotations */}
            <text x="28" y="32" className="bp-svg-text bp-label">DATUM // 00.0</text>
            <text x="530" y="32" className="bp-svg-text bp-label">R = 76.00</text>
            <text x="454" y="166" className="bp-svg-text bp-label">θ = 60.0° SYM</text>
          </g>
        )}

        {kind === 'stochastic' && (
          <g>
            <g className="bp-grid">
              <line className="bp-grid-line" x1="20" y1="30" x2="300" y2="30" />
              <line className="bp-grid-line" x1="20" y1="90" x2="300" y2="90" />
              <line className="bp-grid-line" x1="20" y1="150" x2="300" y2="150" />
              <line className="bp-grid-line" x1="80" y1="15" x2="80" y2="165" />
              <line className="bp-grid-line" x1="160" y1="15" x2="160" y2="165" />
              <line className="bp-grid-line" x1="240" y1="15" x2="240" y2="165" />
            </g>
            <path className="bp-axis" d="M16 90H304M160 12V168" />
            <path className="bp-guide" d="M104 24H216M104 20V28M216 20V28" />
            <circle className="bp-primary" cx="160" cy="90" r="56" />
            <ellipse className="bp-secondary" cx="160" cy="90" rx="86" ry="34" transform="rotate(-18 160 90)" />
            <line className="bp-accent" x1="94" y1="128" x2="226" y2="52" />
            <circle className="bp-node" cx="160" cy="90" r="3" fill="#8060E8" />
            <circle className="bp-node" cx="226" cy="52" r="2.2" fill="#C5C6D0" />
            <circle className="bp-node" cx="94" cy="128" r="2.2" fill="#C5C6D0" />
            <text x="24" y="24" className="bp-svg-text bp-label">κ(θ − v)</text>
            <text x="234" y="158" className="bp-svg-text bp-label">ρ · σ_v</text>
          </g>
        )}

        {kind === 'sabr' && (
          <g>
            <g className="bp-grid">
              <line className="bp-grid-line" x1="20" y1="30" x2="300" y2="30" />
              <line className="bp-grid-line" x1="20" y1="90" x2="300" y2="90" />
              <line className="bp-grid-line" x1="20" y1="150" x2="300" y2="150" />
              <line className="bp-grid-line" x1="80" y1="15" x2="80" y2="165" />
              <line className="bp-grid-line" x1="160" y1="15" x2="160" y2="165" />
              <line className="bp-grid-line" x1="240" y1="15" x2="240" y2="165" />
            </g>
            <path className="bp-axis" d="M16 90H304M160 12V168" />
            <path className="bp-guide" d="M48 44V142M272 44V142" />
            <path className="bp-primary" d="M48 44 Q160 156 272 44" />
            <path className="bp-secondary" d="M62 142 L160 32 L258 142" />
            <line className="bp-accent" x1="108" y1="90" x2="212" y2="90" />
            <circle className="bp-node" cx="160" cy="100" r="3" fill="#8060E8" />
            <circle className="bp-node" cx="160" cy="32" r="2.2" fill="#C5C6D0" />
            <text x="24" y="24" className="bp-svg-text bp-label">α · β · ρ</text>
            <text x="228" y="158" className="bp-svg-text bp-label">F^(1−β)</text>
          </g>
        )}

        {kind === 'hmm' && (
          <g>
            <g className="bp-grid">
              <line className="bp-grid-line" x1="20" y1="30" x2="300" y2="30" />
              <line className="bp-grid-line" x1="20" y1="90" x2="300" y2="90" />
              <line className="bp-grid-line" x1="20" y1="150" x2="300" y2="150" />
              <line className="bp-grid-line" x1="80" y1="15" x2="80" y2="165" />
              <line className="bp-grid-line" x1="160" y1="15" x2="160" y2="165" />
              <line className="bp-grid-line" x1="240" y1="15" x2="240" y2="165" />
            </g>
            <path className="bp-axis" d="M16 90H304M160 12V168" />
            <circle className="bp-primary" cx="100" cy="90" r="26" />
            <circle className="bp-accent" cx="220" cy="90" r="26" />
            <path className="bp-secondary" d="M124 76 Q160 44 196 76" />
            <path className="bp-secondary" d="M196 104 Q160 136 124 104" />
            <path className="bp-secondary" d="M84 68 C68 38, 114 38, 102 64" />
            <path className="bp-secondary" d="M218 64 C206 38, 252 38, 236 68" />
            <circle className="bp-node" cx="160" cy="60" r="2.2" fill="#8060E8" />
            <circle className="bp-node" cx="160" cy="120" r="2.2" fill="#C5C6D0" />
            <text x="94" y="94" className="bp-svg-text bp-label">S₀</text>
            <text x="214" y="94" className="bp-svg-text bp-label">S₁</text>
            <text x="142" y="24" className="bp-svg-text bp-label">P(S₁|S₀)</text>
          </g>
        )}

        {kind === 'ml' && (
          <g>
            <g className="bp-grid">
              <line className="bp-grid-line" x1="20" y1="30" x2="300" y2="30" />
              <line className="bp-grid-line" x1="20" y1="90" x2="300" y2="90" />
              <line className="bp-grid-line" x1="20" y1="150" x2="300" y2="150" />
              <line className="bp-grid-line" x1="80" y1="15" x2="80" y2="165" />
              <line className="bp-grid-line" x1="160" y1="15" x2="160" y2="165" />
              <line className="bp-grid-line" x1="240" y1="15" x2="240" y2="165" />
            </g>
            <path className="bp-axis" d="M16 90H304M160 12V168" />
            <path className="bp-guide" d="M110 72V104M210 76V108" />
            <polygon className="bp-secondary" points="70,132 136,42 250,48 184,138" />
            <line className="bp-primary" x1="50" y1="120" x2="270" y2="60" />
            <line className="bp-accent" x1="160" y1="30" x2="160" y2="150" />
            <circle className="bp-node" cx="160" cy="90" r="3" fill="#8060E8" />
            <circle className="bp-node" cx="110" cy="104" r="2.2" fill="#C5C6D0" />
            <circle className="bp-node" cx="210" cy="76" r="2.2" fill="#C5C6D0" />
            <text x="24" y="24" className="bp-svg-text bp-label">⟨w, x⟩ = 0</text>
            <text x="228" y="158" className="bp-svg-text bp-label">R^d → ℝ</text>
          </g>
        )}

        {kind === 'philosophy' && (
          <g>
            <g className="bp-grid">
              <line className="bp-grid-line" x1="24" y1="45" x2="396" y2="45" />
              <line className="bp-grid-line" x1="24" y1="115" x2="396" y2="115" />
              <line className="bp-grid-line" x1="24" y1="185" x2="396" y2="185" />
              <line className="bp-grid-line" x1="110" y1="18" x2="110" y2="212" />
              <line className="bp-grid-line" x1="210" y1="18" x2="210" y2="212" />
              <line className="bp-grid-line" x1="310" y1="18" x2="310" y2="212" />
            </g>

            {/* Primary symmetry & proportion axes */}
            <path className="bp-axis" d="M20 115H400M210 14V216" />
            <path className="bp-guide" d="M110 34H310M110 30V38M310 30V38" />

            {/* Vesica piscis / interlocking axiom circles */}
            <circle className="bp-secondary" cx="168" cy="115" r="66" />
            <circle className="bp-secondary" cx="252" cy="115" r="66" />
            <circle className="bp-primary" cx="210" cy="115" r="84" />

            {/* Inscribed precision triangle & V-symmetry */}
            <polygon className="bp-primary" points="210,31 137,157 283,157" />
            <path className="bp-accent" d="M168 62 L210 157 L252 62" />

            {/* Focal vertices */}
            <circle className="bp-node" cx="210" cy="31" r="2.8" fill="#C5C6D0" />
            <circle className="bp-node" cx="210" cy="157" r="3.2" fill="#8060E8" />
            <circle className="bp-node" cx="168" cy="62" r="2.4" fill="#8060E8" />
            <circle className="bp-node" cx="252" cy="62" r="2.4" fill="#8060E8" />

            {/* Annotations */}
            <text x="26" y="28" className="bp-svg-text bp-label">AXIOM 01 // INVARIANCE</text>
            <text x="292" y="28" className="bp-svg-text bp-label">Φ = 1.618</text>
            <text x="26" y="206" className="bp-svg-text bp-label">HYPOTHESIS → VALIDATION</text>
          </g>
        )}
      </svg>
    </div>
  );
}
