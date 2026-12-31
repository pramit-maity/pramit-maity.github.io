'use client';

import { motion } from 'framer-motion';
import { usePrefersReducedMotion } from '@/hooks/useMedia';

interface CheckmarkDrawProps {
  size?: number;
  className?: string;
  strokeWidth?: number;
  ring?: boolean;
}

export function CheckmarkDraw({
  size = 20,
  className = '',
  strokeWidth = 2.4,
  ring = false,
}: CheckmarkDrawProps) {
  const reduced = usePrefersReducedMotion();
  const transition = reduced ? { duration: 0 } : { duration: 0.38, ease: 'easeOut' as const };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {ring ? (
        <motion.circle
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth={strokeWidth * 0.65}
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0, opacity: 0.25 }}
          animate={{ pathLength: 1, opacity: 0.45 }}
          transition={{ ...transition, duration: reduced ? 0 : 0.55, ease: 'easeInOut' }}
        />
      ) : null}
      <motion.path
        d="M5.5 12.6l4.2 4.2L18.9 7.2"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ ...transition, delay: reduced ? 0 : ring ? 0.28 : 0 }}
      />
    </svg>
  );
}
