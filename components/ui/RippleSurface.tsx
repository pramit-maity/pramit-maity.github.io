'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/hooks/useMedia';

interface Ripple {
  x: number;
  y: number;
  start: number;
  strength: number;
  maxRadius: number;
  hue: number;
  rings: number;
}

interface RippleSurfaceProps {
  children: ReactNode;
  className?: string;
}

const DURATION = 1180;
const MAX_RIPPLES = 22;

function drawRing(
  ctx: CanvasRenderingContext2D,
  ripple: Ripple,
  radius: number,
  alpha: number,
  lineScale: number,
  phase: number,
) {
  if (radius < 1.5 || alpha <= 0.004) return;

  // Refraction band: a bright crest with a dark inner trough so the ring
  // reads as a bent water surface, not a flat circle.
  const inner = radius * 0.78;
  const outer = radius * 1.14;
  const band = ctx.createRadialGradient(ripple.x, ripple.y, inner, ripple.x, ripple.y, outer);
  band.addColorStop(0, 'rgba(255, 255, 255, 0)');
  band.addColorStop(0.36, `rgba(255, 255, 255, ${(alpha * 0.18).toFixed(4)})`);
  band.addColorStop(0.55, `rgba(255, 255, 255, ${(alpha * 0.44).toFixed(4)})`);
  band.addColorStop(0.66, `rgba(8, 6, 24, ${(alpha * 0.22).toFixed(4)})`);
  band.addColorStop(0.86, `rgba(255, 255, 255, ${(alpha * 0.1).toFixed(4)})`);
  band.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = band;
  ctx.beginPath();
  ctx.arc(ripple.x, ripple.y, outer, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1, lineScale * 1.1);

  // Bright specular arc on the upper-left of the crest.
  ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.86).toFixed(4)})`;
  ctx.beginPath();
  ctx.arc(ripple.x, ripple.y, radius, Math.PI * 0.86 + phase, Math.PI * 1.62 + phase);
  ctx.stroke();

  // Soft coloured arc picks up the ripple hue on the right side.
  ctx.strokeStyle = `hsla(${ripple.hue}, 100%, 82%, ${(alpha * 0.5).toFixed(4)})`;
  ctx.beginPath();
  ctx.arc(ripple.x, ripple.y, radius * 0.97, Math.PI * 1.74 + phase, Math.PI * 2.14 + phase);
  ctx.stroke();

  // Dark edge on the lower-right gives the crest thickness.
  ctx.strokeStyle = `rgba(10, 8, 34, ${(alpha * 0.32).toFixed(4)})`;
  ctx.beginPath();
  ctx.arc(ripple.x, ripple.y, radius * 1.03, Math.PI * 0.04 + phase, Math.PI * 0.52 + phase);
  ctx.stroke();
}

/**
 * Canvas 2D water surface for media cards. Moving the pointer drags a chain
 * of small rings across the image; a click drops a larger ring with trailing
 * crests and a bright splash core. It never blocks links or scrolling.
 */
export function RippleSurface({ children, className = '' }: RippleSurfaceProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas || reduced) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ripples: Ripple[] = [];
    let rafId = 0;
    let lastMoveAt = 0;
    let lastX = 0;
    let lastY = 0;
    let hasLast = false;
    let disposed = false;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(2, Math.round(rect.width * dpr));
      const height = Math.max(2, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };

    const draw = (now: number) => {
      rafId = 0;
      if (disposed) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const lineScale = Math.max(1, canvas.width / 380);

      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const ripple = ripples[i];
        const age = now - ripple.start;
        if (age >= DURATION) {
          ripples.splice(i, 1);
          continue;
        }
        const t = Math.max(0, age / DURATION);
        // Fast expansion that eases out, with a quick fade-in and slow fade-out.
        const grow = 1 - Math.pow(1 - t, 2.7);
        const fade = Math.pow(1 - t, 1.55) * Math.min(1, t * 12);
        const alpha = ripple.strength * fade;

        // Trailing crests: two inner rings chase the main crest and shrink.
        for (let ring = ripple.rings - 1; ring >= 1; ring -= 1) {
          const delay = ring * 0.075;
          const ringT = Math.max(0, (t - delay) / (1 - delay));
          if (ringT <= 0) continue;
          const ringGrow = 1 - Math.pow(1 - ringT, 2.7);
          const ringFade = Math.pow(1 - ringT, 1.7) * Math.min(1, ringT * 11);
          drawRing(
            ctx,
            ripple,
            ripple.maxRadius * ringGrow * (1 - ring * 0.16),
            ripple.strength * ringFade * (0.62 - ring * 0.1),
            lineScale * (1 - ring * 0.12),
            ring * 0.22,
          );
        }

        // Main crest.
        drawRing(ctx, ripple, ripple.maxRadius * grow, alpha, lineScale, 0);

        // Splash core right after the drop lands.
        if (t < 0.32) {
          const core = 1 - t / 0.32;
          const coreRadius = ripple.maxRadius * (0.22 + 0.34 * grow);
          const glow = ctx.createRadialGradient(
            ripple.x,
            ripple.y,
            0,
            ripple.x,
            ripple.y,
            coreRadius,
          );
          glow.addColorStop(0, `rgba(255, 255, 255, ${(core * 0.62 * ripple.strength).toFixed(4)})`);
          glow.addColorStop(0.42, `hsla(${ripple.hue}, 100%, 86%, ${(core * 0.3 * ripple.strength).toFixed(4)})`);
          glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(ripple.x, ripple.y, coreRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (ripples.length > 0) {
        rafId = requestAnimationFrame(draw);
      }
    };

    const addRipple = (
      clientX: number,
      clientY: number,
      strength: number,
      maxRadius: number,
      rings: number,
    ) => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      ripples.push({
        x: (clientX - rect.left) * dpr,
        y: (clientY - rect.top) * dpr,
        start: performance.now(),
        strength,
        maxRadius: maxRadius * dpr,
        hue: 224 + Math.round(Math.random() * 84),
        rings,
      });
      if (ripples.length > MAX_RIPPLES) ripples.splice(0, ripples.length - MAX_RIPPLES);
      if (!rafId) rafId = requestAnimationFrame(draw);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const now = performance.now();
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      const distance = Math.hypot(dx, dy);
      if (hasLast && now - lastMoveAt < 48 && distance < 16) return;
      if (hasLast && now - lastMoveAt < 36) return;
      lastMoveAt = now;
      lastX = event.clientX;
      lastY = event.clientY;
      hasLast = true;
      // Faster pointer motion drops stronger rings.
      const speed = Math.min(1, distance / 46);
      addRipple(event.clientX, event.clientY, 0.4 + speed * 0.34, 58 + speed * 46, 2);
    };

    const onPointerDown = (event: PointerEvent) => {
      lastMoveAt = performance.now();
      addRipple(event.clientX, event.clientY, 1, 210, 3);
    };

    const onPointerLeave = () => {
      hasLast = false;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(wrap);
    wrap.addEventListener('pointermove', onPointerMove, { passive: true });
    wrap.addEventListener('pointerdown', onPointerDown, { passive: true });
    wrap.addEventListener('pointerleave', onPointerLeave, { passive: true });
    resize();

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      wrap.removeEventListener('pointermove', onPointerMove);
      wrap.removeEventListener('pointerdown', onPointerDown);
      wrap.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [reduced]);

  return (
    <div ref={wrapRef} className={`ripple-surface ${className}`}>
      {children}
      <canvas ref={canvasRef} className="ripple-surface__canvas" aria-hidden="true" />
    </div>
  );
}
