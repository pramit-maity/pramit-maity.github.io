'use client';

import dynamic from 'next/dynamic';
import { motion, useScroll, useTransform } from 'framer-motion';
import { usePointerFine, usePrefersReducedMotion } from '@/hooks/useMedia';
import { useTheme } from '@/components/providers/ThemeProvider';
import { ParticleField } from './ParticleField';

const FluidCanvas = dynamic(
  () => import('./FluidCanvas').then((mod) => mod.FluidCanvas),
  { ssr: false, loading: () => null },
);

/**
 * Fixed 100dvh abstract backdrop: mesh gradients, organic blobs, grain and the
 * WebGL fluid cursor layer. Blobs drift at different depths while the page scrolls.
 */
export function AmbientBackground() {
  const { theme } = useTheme();
  const reduced = usePrefersReducedMotion();
  const finePointer = usePointerFine();
  const { scrollYProgress } = useScroll();

  const y1 = useTransform(scrollYProgress, [0, 1], [0, -170]);
  const y2 = useTransform(scrollYProgress, [0, 1], [0, 190]);
  const y3 = useTransform(scrollYProgress, [0, 1], [0, -110]);
  const y4 = useTransform(scrollYProgress, [0, 1], [0, 240]);
  const y5 = useTransform(scrollYProgress, [0, 1], [0, -220]);
  const x1 = useTransform(scrollYProgress, [0, 1], [0, 90]);
  const x2 = useTransform(scrollYProgress, [0, 1], [0, -120]);

  return (
    <div className="site-bg" aria-hidden="true">
      <div className="site-bg__mesh" />
      <div className="site-bg__blobs">
        <motion.div className="bg-blob bg-blob--1" style={reduced ? undefined : { y: y1, x: x1 }} />
        <motion.div className="bg-blob bg-blob--2" style={reduced ? undefined : { y: y2, x: x2 }} />
        <motion.div className="bg-blob bg-blob--3" style={reduced ? undefined : { y: y3 }} />
        <motion.div className="bg-blob bg-blob--4" style={reduced ? undefined : { y: y4, x: x2 }} />
        <motion.div className="bg-blob bg-blob--5" style={reduced ? undefined : { y: y5, x: x1 }} />
      </div>
      <div className="site-bg__rings">
        <span className="bg-ring bg-ring--1" />
        <span className="bg-ring bg-ring--2" />
        <span className="bg-ring bg-ring--3" />
        <span className="bg-ring bg-ring--4" />
      </div>
      <ParticleField theme={theme} reduced={reduced} />
      {finePointer && !reduced ? <FluidCanvas theme={theme} /> : null}
      <div className="site-bg__noise" />
      <div className="site-bg__vignette" />
    </div>
  );
}
