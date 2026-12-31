'use client';

import { useEffect, useRef } from 'react';
import type { Theme } from '@/components/providers/ThemeProvider';

interface ParticleFieldProps {
  theme: Theme;
  reduced: boolean;
}

interface Particle {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  phase: number;
  wobble: number;
  color: number;
  alpha: number;
}

const COLORS: Record<Theme, Array<[number, number, number]>> = {
  light: [
    [91, 61, 245],
    [255, 122, 102],
    [27, 167, 196],
    [232, 72, 160],
    [245, 158, 11],
  ],
  dark: [
    [185, 164, 255],
    [108, 216, 255],
    [255, 154, 133],
    [255, 138, 200],
    [126, 232, 194],
  ],
};

function makeSprite([r, g, b]: [number, number, number], size = 64): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext('2d');
  if (!ctx) return sprite;
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  gradient.addColorStop(0.28, `rgba(${r}, ${g}, ${b}, 0.72)`);
  gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return sprite;
}

/**
 * Lightweight 2D canvas field of drifting, glowing particles. The palette follows
 * the active theme (soft ink tones on light glass, luminous tones on dark glass)
 * and the animation stops when the tab is hidden or reduced motion is requested.
 */
export function ParticleField({ theme, reduced }: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette = COLORS[theme];
    const sprites = palette.map((color) => makeSprite(color));
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let rafId = 0;
    let last = 0;
    let visible = !document.hidden;
    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    const createParticles = () => {
      const area = width * height;
      const count = Math.round(Math.min(62, Math.max(22, area / 26000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 5 + Math.random() * 22,
        vx: (Math.random() - 0.5) * (theme === 'dark' ? 10 : 7),
        vy: (Math.random() - 0.5) * (theme === 'dark' ? 8 : 6) - 2,
        phase: Math.random() * Math.PI * 2,
        wobble: 0.35 + Math.random() * 0.9,
        color: Math.floor(Math.random() * palette.length),
        alpha: theme === 'dark' ? 0.2 + Math.random() * 0.34 : 0.1 + Math.random() * 0.18,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      createParticles();
      draw(0, true);
    };

    const draw = (dt: number, force = false) => {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = theme === 'dark' ? 'lighter' : 'source-over';

      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 2.2 + 0.05);
      pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 2.2 + 0.05);
      const shiftX = (pointer.x - 0.5) * (theme === 'dark' ? 34 : 22);
      const shiftY = (pointer.y - 0.5) * (theme === 'dark' ? 24 : 16);
      const time = performance.now() * 0.001;

      for (const particle of particles) {
        if (!force) {
          particle.x += (particle.vx + Math.sin(time * particle.wobble + particle.phase) * 5) * dt;
          particle.y += (particle.vy + Math.cos(time * particle.wobble * 0.8 + particle.phase) * 4) * dt;
          if (particle.x < -50) particle.x = width + 50;
          if (particle.x > width + 50) particle.x = -50;
          if (particle.y < -50) particle.y = height + 50;
          if (particle.y > height + 50) particle.y = -50;
        }
        const depth = particle.radius / 27;
        const x = particle.x + shiftX * depth;
        const y = particle.y + shiftY * depth;
        const size = particle.radius * 2;
        const pulse = force ? 1 : 0.82 + Math.sin(time * 0.9 + particle.phase) * 0.18;
        ctx.globalAlpha = particle.alpha * pulse;
        ctx.drawImage(sprites[particle.color], x - size / 2, y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!visible) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      draw(dt);
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId || reduced || !visible) return;
      last = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const onPointerMove = (event: PointerEvent) => {
      pointer.tx = event.clientX / Math.max(1, window.innerWidth);
      pointer.ty = event.clientY / Math.max(1, window.innerHeight);
    };

    const onVisibility = () => {
      visible = !document.hidden;
      if (visible) {
        if (reduced) draw(0, true);
        else start();
      } else {
        stop();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      resize();
    });

    resize();
    resizeObserver.observe(canvas);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    if (!reduced) start();

    return () => {
      stop();
      resizeObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduced, theme]);

  return <canvas ref={canvasRef} className="particle-canvas" aria-hidden="true" />;
}
