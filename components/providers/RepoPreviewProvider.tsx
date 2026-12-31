'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { Clock, GitFork, Star } from 'lucide-react';
import type { GitHubRepo } from '@/lib/types';
import { formatDate, formatNumber } from '@/lib/format';
import { languageColor } from '@/lib/language-colors';
import { usePointerFine, usePrefersReducedMotion } from '@/hooks/useMedia';

interface PreviewContextValue {
  show: (repo: GitHubRepo, x: number, y: number) => void;
  move: (x: number, y: number) => void;
  hide: () => void;
}

const PreviewContext = createContext<PreviewContextValue>({
  show: () => undefined,
  move: () => undefined,
  hide: () => undefined,
});

const PREVIEW_WIDTH = 320;
const PREVIEW_HEIGHT = 250;
const OFFSET = 20;

function clampPosition(x: number, y: number): { x: number; y: number } {
  const maxX = window.innerWidth - PREVIEW_WIDTH - 14;
  const maxY = window.innerHeight - PREVIEW_HEIGHT - 14;
  let nextX = x + OFFSET;
  let nextY = y + OFFSET;
  if (nextX > maxX) nextX = x - PREVIEW_WIDTH - OFFSET;
  if (nextY > maxY) nextY = y - PREVIEW_HEIGHT - OFFSET;
  return {
    x: Math.max(10, Math.min(maxX, nextX)),
    y: Math.max(10, Math.min(maxY, nextY)),
  };
}

/**
 * Curved-glass floating preview that follows the cursor over repository links.
 * Uses GSAP quickTo for GPU transforms and stays pointer-events: none.
 */
export function RepoPreviewProvider({ children }: { children: ReactNode }) {
  const finePointer = usePointerFine();
  const reduced = usePrefersReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const xTo = useRef<((value: number) => void) | null>(null);
  const yTo = useRef<((value: number) => void) | null>(null);
  const hideTimer = useRef<number | null>(null);
  const [repo, setRepo] = useState<GitHubRepo | null>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card || !finePointer) return;
    gsap.set(card, { x: -9999, y: -9999, opacity: 0, scale: 0.94 });
    xTo.current = gsap.quickTo(card, 'x', { duration: 0.32, ease: 'power3.out' });
    yTo.current = gsap.quickTo(card, 'y', { duration: 0.32, ease: 'power3.out' });
    return () => {
      gsap.killTweensOf(card);
      xTo.current = null;
      yTo.current = null;
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, [finePointer]);

  const show = useCallback(
    (nextRepo: GitHubRepo, x: number, y: number) => {
      if (!finePointer || reduced) return;
      const card = cardRef.current;
      if (!card) return;
      if (hideTimer.current) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
      const position = clampPosition(x, y);
      setRepo(nextRepo);
      xTo.current?.(position.x);
      yTo.current?.(position.y);
      gsap.to(card, { opacity: 1, scale: 1, duration: 0.22, ease: 'power3.out', overwrite: 'auto' });
    },
    [finePointer, reduced],
  );

  const move = useCallback(
    (x: number, y: number) => {
      if (!finePointer || reduced) return;
      const position = clampPosition(x, y);
      xTo.current?.(position.x);
      yTo.current?.(position.y);
    },
    [finePointer, reduced],
  );

  const hide = useCallback(() => {
    const card = cardRef.current;
    if (!card) return;
    gsap.to(card, { opacity: 0, scale: 0.95, duration: 0.18, ease: 'power2.in', overwrite: 'auto' });
  }, []);

  const value = useMemo(() => ({ show, move, hide }), [show, move, hide]);

  return (
    <PreviewContext.Provider value={value}>
      {children}
      <div ref={cardRef} className="glass repo-preview" aria-hidden="true">
        {repo ? (
          <>
            <div className="repo-preview__top">
              <span className="repo-preview__eyebrow">Repository preview</span>
              <span className="repo-preview__lang">
                <span className="lang-dot" style={{ background: languageColor(repo.language) }} />
                {repo.language ?? 'No language'}
              </span>
            </div>
            <p className="repo-preview__title">{repo.name}</p>
            <p className="repo-preview__desc">{repo.description ?? 'No description provided.'}</p>
            <div className="repo-preview__meta">
              <span>
                <Star size={13} aria-hidden="true" /> {formatNumber(repo.stargazers_count)}
              </span>
              <span>
                <GitFork size={13} aria-hidden="true" /> {formatNumber(repo.forks_count)}
              </span>
              <span>
                <Clock size={13} aria-hidden="true" /> {formatDate(repo.pushed_at || repo.updated_at)}
              </span>
            </div>
            <span className="repo-preview__hint">Open on GitHub ↗</span>
          </>
        ) : null}
      </div>
    </PreviewContext.Provider>
  );
}

export function useRepoPreview(): PreviewContextValue {
  return useContext(PreviewContext);
}
