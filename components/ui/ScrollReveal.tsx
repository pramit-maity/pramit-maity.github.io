'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { usePrefersReducedMotion } from '@/hooks/useMedia';

type RevealVariant = 'wipe-up' | 'wipe-right' | 'rise' | 'scale';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  variant?: RevealVariant;
  delay?: number;
  as?: 'div' | 'section' | 'header' | 'li' | 'article';
}

const INITIAL: Record<RevealVariant, gsap.TweenVars> = {
  'wipe-up': { clipPath: 'inset(22% 4% 0% 4% round 30px)', y: 28, opacity: 0 },
  'wipe-right': { clipPath: 'inset(0% 100% 0% 0% round 24px)', y: 0, opacity: 1 },
  rise: { clipPath: 'inset(0% 0% 0% 0%)', y: 32, opacity: 0 },
  scale: { clipPath: 'inset(8% 4% 8% 4% round 28px)', scale: 0.96, opacity: 0 },
};

const FINAL: gsap.TweenVars = {
  clipPath: 'inset(0% 0% 0% 0% round 0px)',
  y: 0,
  x: 0,
  scale: 1,
  opacity: 1,
};

/**
 * Scroll-triggered clip-path wipe / rise. The inline clip-path is removed after
 * the tween so glass shadows are never clipped once the element settles.
 */
export function ScrollReveal({
  children,
  className = '',
  variant = 'wipe-up',
  delay = 0,
  as: Tag = 'div',
}: ScrollRevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const reduced = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || reduced) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        element,
        { ...INITIAL[variant] },
        {
          ...FINAL,
          duration: 0.9,
          delay,
          ease: 'power3.out',
          clearProps: 'clipPath',
          scrollTrigger: {
            trigger: element,
            start: 'top 88%',
            once: true,
          },
        },
      );
    }, element);

    return () => ctx.revert();
  }, [delay, reduced, variant]);

  return (
    <Tag ref={ref as never} className={className}>
      {children}
    </Tag>
  );
}
