'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ElementType,
  type PointerEvent,
} from 'react';
import { usePrefersReducedMotion } from '@/hooks/useMedia';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\<>+*#';

function scramble(text: string, resolved: number): string {
  let output = '';
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === ' ' || char === '\n') {
      output += char;
    } else if (i < resolved) {
      output += char;
    } else {
      output += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    }
  }
  return output;
}

interface DecodeTextProps {
  text: string;
  id?: string;
  as?: ElementType;
  className?: string;
  trigger?: 'mount' | 'view' | 'hover';
  duration?: number;
  delay?: number;
  decorative?: boolean;
}

/**
 * Reusable character decode/scramble. Reserves the final text width so the
 * surrounding layout never jumps while characters resolve.
 */
export function DecodeText({
  text,
  id,
  as: Tag = 'span',
  className = '',
  trigger = 'mount',
  duration = 720,
  delay = 0,
  decorative = false,
}: DecodeTextProps) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(text);
  const rootRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const startedRef = useRef(false);

  const stop = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const run = useCallback(
    (customDuration = duration) => {
      if (reduced) {
        setDisplay(text);
        return;
      }
      stop();
      const startAt = performance.now() + delay;
      const total = Math.max(180, customDuration);

      const tick = (now: number) => {
        if (now < startAt) {
          setDisplay(scramble(text, 0));
          frameRef.current = requestAnimationFrame(tick);
          return;
        }
        const progress = Math.min(1, (now - startAt) / total);
        const eased = 1 - Math.pow(1 - progress, 2.2);
        const resolved = Math.floor(eased * text.length);
        if (progress >= 1) {
          setDisplay(text);
          frameRef.current = null;
          return;
        }
        setDisplay(scramble(text, resolved));
        frameRef.current = requestAnimationFrame(tick);
      };

      setDisplay(scramble(text, 0));
      frameRef.current = requestAnimationFrame(tick);
    },
    [delay, duration, reduced, stop, text],
  );

  useEffect(() => {
    if (reduced) {
      stop();
      setDisplay(text);
      return;
    }

    if (trigger === 'mount') {
      // Always restart from the top on effect setup so development effect
      // replays (and remounts) cannot leave the scrambled frame frozen.
      startedRef.current = true;
      run();
      return stop;
    }

    if (trigger === 'view') {
      const element = rootRef.current;
      if (!element || startedRef.current) return;
      if (typeof IntersectionObserver === 'undefined') {
        startedRef.current = true;
        run();
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting && !startedRef.current) {
            startedRef.current = true;
            run();
            observer.disconnect();
          }
        },
        { threshold: 0.5 },
      );
      observer.observe(element);
      return () => {
        observer.disconnect();
        stop();
      };
    }

    return () => {
      stop();
    };
  }, [reduced, run, stop, text, trigger]);

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (trigger !== 'hover' || event.pointerType !== 'mouse') return;
    run(Math.min(duration, 360));
  };

  const handlePointerLeave = () => {
    if (trigger !== 'hover') return;
    // Let the short decode finish; it is under 360 ms.
  };

  return (
    <Tag
      ref={rootRef}
      id={id}
      className={`decode ${className}`}
      aria-label={decorative ? undefined : text}
      aria-hidden={decorative || undefined}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
    >
      <span className="decode__sizer" aria-hidden="true">
        {text}
      </span>
      <span className="decode__live" aria-hidden="true">
        {display}
      </span>
    </Tag>
  );
}
