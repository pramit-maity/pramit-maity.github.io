'use client';

import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { useInView } from '@/hooks/useInView';
import { formatNumber } from '@/lib/format';

interface OdometerProps {
  value: number;
  label: string;
  className?: string;
}

type Phase = 'idle' | 'start' | 'run' | 'live';

/**
 * Rolling vertical digit counter. Server markup already shows the real value,
 * then the digits roll from zero the first time the counter enters view.
 */
export function Odometer({ value, label, className = '' }: OdometerProps) {
  const reduced = usePrefersReducedMotion();
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.4, once: true });
  const [phase, setPhase] = useState<Phase>('idle');
  const rolledRef = useRef(false);

  useEffect(() => {
    if (!inView || rolledRef.current || reduced) return;
    rolledRef.current = true;
    setPhase('start');
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setPhase('run'));
    });
    const timer = window.setTimeout(() => setPhase('live'), 1250);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [inView, reduced]);

  const formatted = formatNumber(value);
  const isStart = phase === 'start';

  return (
    <span
      ref={ref}
      className={`odometer ${className}`}
      role="img"
      aria-label={`${label}: ${formatted}`}
    >
      <span className="sr-only">
        {label}: {formatted}
      </span>
      <span className="odometer__row" aria-hidden="true">
        {reduced ? (
          <span className="odometer__plain">{formatted}</span>
        ) : (
          Array.from(formatted).map((char, index) => {
            if (char === ',' || char === '.') {
              return (
                <span key={`sep-${index}`} className="odometer__sep">
                  {char}
                </span>
              );
            }
            const digit = Number.parseInt(char, 10) || 0;
            return (
              <span key={`digit-${index}`} className="odometer__col">
                <span
                  className={`odometer__strip ${
                    phase === 'run' || phase === 'live' ? 'is-rolling' : ''
                  }`}
                  style={{ transform: `translateY(-${isStart ? 0 : digit}em)` }}
                >
                  {Array.from({ length: 10 }).map((_, n) => (
                    <span key={n}>{n}</span>
                  ))}
                </span>
              </span>
            );
          })
        )}
      </span>
    </span>
  );
}
