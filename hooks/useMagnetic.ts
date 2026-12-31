'use client';

import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { usePointerFine, usePrefersReducedMotion } from './useMedia';

/**
 * Cursor-following specular highlight plus a small magnetic pull.
 * Disabled on touch devices and when reduced motion is requested.
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.2) {
  const ref = useRef<T | null>(null);
  const fine = usePointerFine();
  const reduced = usePrefersReducedMotion();
  const moveX = useRef<((value: number) => void) | null>(null);
  const moveY = useRef<((value: number) => void) | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (!fine || reduced) {
      moveX.current = null;
      moveY.current = null;
      return;
    }

    moveX.current = gsap.quickTo(element, 'x', { duration: 0.35, ease: 'power3.out' });
    moveY.current = gsap.quickTo(element, 'y', { duration: 0.35, ease: 'power3.out' });

    return () => {
      gsap.killTweensOf(element);
      gsap.set(element, { clearProps: 'transform' });
      moveX.current = null;
      moveY.current = null;
    };
  }, [fine, reduced]);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<T>) => {
      if (!fine || reduced) return;
      const element = ref.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      element.style.setProperty('--mx', `${x}px`);
      element.style.setProperty('--my', `${y}px`);
      const offsetX = (x / rect.width - 0.5) * 2 * strength * Math.min(rect.width, 180);
      const offsetY = (y / rect.height - 0.5) * 2 * strength * Math.min(rect.height, 80);
      moveX.current?.(offsetX);
      moveY.current?.(offsetY);
    },
    [fine, reduced, strength],
  );

  const onPointerLeave = useCallback(() => {
    if (!fine || reduced) return;
    moveX.current?.(0);
    moveY.current?.(0);
  }, [fine, reduced]);

  return { ref, onPointerMove, onPointerLeave };
}
