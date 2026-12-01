import { useEffect, useRef } from 'react';

export type LiquidLensVariant = 'hero' | 'models';

type Props = {
  variant: LiquidLensVariant;
  className?: string;
};

/**
 * Interactive liquid-glass optical lens overlay.
 * - Renders an organic, velocity-deformed fluid boundary (multi-harmonic polar contour)
 *   with smooth inertia and gentle idle fade-out.
 * - Magnifies and reveals hidden mathematical constructions + V-axis geometry beneath
 *   a dark surface, accented with metallic silver (#C5C6D0) and violet (#8060E8) rim highlights.
 * - Pointer-events: none so buttons, links, and scrolling are never blocked.
 * - Simplified tap-reveal on touch devices; disabled when prefers-reduced-motion is set.
 */
export default function LiquidCursorLens({ variant, className = '' }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const rect = parent.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();

    let targetX = width * 0.5;
    let targetY = height * 0.5;
    let curX = targetX;
    let curY = targetY;
    let velX = 0;
    let velY = 0;
    let alpha = 0;
    let targetAlpha = 0;
    let lastMoveTime = 0;
    let phase = 0;
    let rafId = 0;
    let running = false;

    const wake = () => {
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(render);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = parent.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        targetX = e.clientX - rect.left;
        targetY = e.clientY - rect.top;
        targetAlpha = 1;
        lastMoveTime = performance.now();
        wake();
      } else {
        targetAlpha = 0;
      }
    };

    const onPointerLeave = () => {
      targetAlpha = 0;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!isTouch || e.touches.length === 0) return;
      const rect = parent.getBoundingClientRect();
      const t = e.touches[0];
      targetX = t.clientX - rect.left;
      targetY = t.clientY - rect.top;
      curX = targetX;
      curY = targetY;
      targetAlpha = 0.85;
      lastMoveTime = performance.now();
      wake();
    };

    const drawFluidPath = (cx: number, cy: number, baseR: number, stretch: number, angle: number, t: number) => {
      const steps = 64;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const wave1 = Math.sin(theta * 3 + t * 1.4) * 0.055;
        const wave2 = Math.cos(theta * 5 - t * 1.9) * 0.032;
        const dirAlign = Math.cos(theta - angle);
        const velDeform = 1 + dirAlign * dirAlign * stretch * 0.22;
        const r = baseR * (1 + wave1 + wave2) * velDeform;
        const px = cx + Math.cos(theta) * r;
        const py = cy + Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    const drawHiddenConstructions = (cx: number, cy: number, mag: number) => {
      ctx.save();
      // Optical magnification centered on cursor
      ctx.translate(cx, cy);
      ctx.scale(mag, mag);
      ctx.translate(-cx, -cy);

      // Fine polar/orthogonal drafting grid
      ctx.strokeStyle = 'rgba(197, 198, 208, 0.16)';
      ctx.lineWidth = 0.8;
      const step = 36;
      ctx.beginPath();
      for (let x = 0; x <= width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      if (variant === 'hero') {
        const anchorX = width * 0.72;
        const anchorY = height * 0.5;
        const radius = Math.min(width, height) * 0.3;

        // Concentric geometric rings
        ctx.strokeStyle = 'rgba(197, 198, 208, 0.34)';
        ctx.lineWidth = 1;
        [0.45, 0.75, 1, 1.28].forEach(m => {
          ctx.beginPath();
          ctx.arc(anchorX, anchorY, radius * m, 0, Math.PI * 2);
          ctx.stroke();
        });

        // Radial symmetry axes & V-construction vectors
        ctx.strokeStyle = 'rgba(128, 96, 232, 0.55)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(anchorX - radius * 0.72, anchorY - radius * 0.65);
        ctx.lineTo(anchorX, anchorY + radius * 0.75);
        ctx.lineTo(anchorX + radius * 0.72, anchorY - radius * 0.65);
        ctx.stroke();

        // Crosshair ticks
        ctx.strokeStyle = 'rgba(197, 198, 208, 0.28)';
        ctx.beginPath();
        ctx.moveTo(anchorX - radius * 1.4, anchorY);
        ctx.lineTo(anchorX + radius * 1.4, anchorY);
        ctx.moveTo(anchorX, anchorY - radius * 1.2);
        ctx.lineTo(anchorX, anchorY + radius * 1.2);
        ctx.stroke();

        // Technical micro-annotations
        ctx.fillStyle = 'rgba(197, 198, 208, 0.72)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText('V-AXIS // θ = 60.0°', anchorX - 58, anchorY + radius * 0.96);
        ctx.fillText('∂²V/∂t² + ½σ²S² = rV', anchorX - 64, anchorY - radius * 0.88);
      } else {
        // Quant Models hidden lattice: diagonal hyperbolic & phase-space arcs
        const cols = 3;
        const rows = 2;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const gx = (width / cols) * (c + 0.5);
            const gy = (height / rows) * (r + 0.5);
            ctx.strokeStyle = 'rgba(197, 198, 208, 0.28)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.arc(gx, gy, 44, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(128, 96, 232, 0.48)';
            ctx.beginPath();
            ctx.moveTo(gx - 56, gy + 28);
            ctx.lineTo(gx + 56, gy - 28);
            ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(197, 198, 208, 0.68)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText('κ(θ − v) · αβρ · P(S₁|S₀)', Math.max(20, cx - 80), Math.max(24, cy - 52));
      }

      ctx.restore();
    };

    const render = (now: number) => {
      phase += 0.025;

      // Idle fade after 950ms of no pointer movement
      if (now - lastMoveTime > (isTouch ? 700 : 950)) {
        targetAlpha = 0;
      }

      const prevX = curX;
      const prevY = curY;
      curX += (targetX - curX) * 0.16;
      curY += (targetY - curY) * 0.16;
      velX = curX - prevX;
      velY = curY - prevY;
      alpha += (targetAlpha - alpha) * 0.09;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (alpha > 0.008) {
        const speed = Math.hypot(velX, velY);
        const stretch = Math.min(1, speed * 0.06);
        const angle = Math.atan2(velY, velX);
        const baseR = isTouch ? 88 : variant === 'hero' ? 124 : 108;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Clip to organic liquid boundary
        drawFluidPath(curX, curY, baseR, stretch, angle, phase);
        ctx.save();
        ctx.clip();

        // Subtle optical glass tint inside lens
        const grad = ctx.createRadialGradient(
          curX - baseR * 0.22,
          curY - baseR * 0.22,
          baseR * 0.08,
          curX,
          curY,
          baseR * 1.15
        );
        grad.addColorStop(0, 'rgba(197, 198, 208, 0.07)');
        grad.addColorStop(0.65, 'rgba(128, 96, 232, 0.06)');
        grad.addColorStop(1, 'rgba(5, 5, 7, 0.02)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        // Reveal & magnify hidden mathematical constructions
        drawHiddenConstructions(curX, curY, 1.12);
        ctx.restore();

        // Metallic silver + restrained violet refractive rim
        drawFluidPath(curX, curY, baseR, stretch, angle, phase);
        const rimGrad = ctx.createLinearGradient(
          curX - baseR,
          curY - baseR,
          curX + baseR,
          curY + baseR
        );
        rimGrad.addColorStop(0, 'rgba(197, 198, 208, 0.52)');
        rimGrad.addColorStop(0.5, 'rgba(128, 96, 232, 0.42)');
        rimGrad.addColorStop(1, 'rgba(197, 198, 208, 0.16)');
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.25;
        ctx.stroke();

        ctx.restore();
      }

      if (alpha <= 0.008 && targetAlpha === 0 && Math.hypot(velX, velY) < 0.05) {
        running = false;
        rafId = 0;
        ctx.clearRect(0, 0, width, height);
        return;
      }

      rafId = requestAnimationFrame(render);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    parent.addEventListener('pointerleave', onPointerLeave, { passive: true });
    parent.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      parent.removeEventListener('pointerleave', onPointerLeave);
      parent.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('resize', resize);
    };
  }, [variant]);

  return <canvas ref={canvasRef} className={`vlt-liquid-lens ${className}`.trim()} aria-hidden="true" />;
}
