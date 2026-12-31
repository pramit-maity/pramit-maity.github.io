'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { animate, motion, useDragControls, useMotionValue, type PanInfo } from 'framer-motion';
import {
  ArrowUpRight,
  Clock,
  Copy,
  EyeOff,
  GitFork,
  Globe,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import type { GitHubRepo } from '@/lib/types';
import { formatDate, formatNumber, safeExternalUrl } from '@/lib/format';
import { languageColor } from '@/lib/language-colors';
import { usePointerFine, usePrefersReducedMotion } from '@/hooks/useMedia';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { DecodeText } from '@/components/ui/DecodeText';
import { RippleSurface } from '@/components/ui/RippleSurface';
import { RepoCover } from '@/components/RepoCover';
import { useRepoPreview } from '@/components/providers/RepoPreviewProvider';

const TRAY_WIDTH = 168;
const SPRING = { type: 'spring' as const, stiffness: 440, damping: 34, mass: 0.7 };

interface RepoCardProps {
  repo: GitHubRepo;
  index: number;
  onHide: (repo: GitHubRepo) => void;
}

export function RepoCard({ repo, index, onHide }: RepoCardProps) {
  const finePointer = usePointerFine();
  const reduced = usePrefersReducedMotion();
  const preview = useRepoPreview();

  const swipeX = useMotionValue(0);
  const dragControls = useDragControls();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const swipeOpenRef = useRef(false);
  const copyTimer = useRef<number | null>(null);
  const [swipeOpen, setSwipeOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyCount, setCopyCount] = useState(0);

  const homepage = safeExternalUrl(repo.homepage);
  const updatedAt = repo.pushed_at || repo.updated_at;
  const description = repo.description || 'No description provided.';

  useEffect(() => {
    if (copyTimer.current) window.clearTimeout(copyTimer.current);
  }, []);

  useEffect(() => {
    if (swipeOpen) preview.hide();
  }, [preview, swipeOpen]);

  const applySwipe = (open: boolean, velocity = 0) => {
    swipeOpenRef.current = open;
    setSwipeOpen(open);
    animate(swipeX, open ? -TRAY_WIDTH : 0, { ...SPRING, velocity });
  };

  const handleCopy = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Clipboard API is unavailable');
      }
      await navigator.clipboard.writeText(repo.html_url);
      setCopied(true);
      setCopyCount((value) => value + 1);
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
      toast.success('Repository URL copied', {
        description: repo.html_url,
        duration: 2800,
      });
    } catch {
      toast.error('Could not copy the URL', {
        description: 'Clipboard access was blocked. Copy the address from the repository page instead.',
      });
    }
  };

  const guardAnchor = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (swipeOpenRef.current) {
      event.preventDefault();
      applySwipe(false);
    }
  };

  const onFrontPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button, input, select, textarea')) return;
    dragControls.start(event);
  };

  const onDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    let next = swipeOpenRef.current;
    if (info.offset.x < -56 || info.velocity.x < -420) next = true;
    else if (info.offset.x > 42 || info.velocity.x > 420) next = false;
    applySwipe(next, info.velocity.x);
  };

  const onCardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!finePointer || reduced || event.pointerType === 'touch') return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    card.style.setProperty('--mx', `${x}px`);
    card.style.setProperty('--my', `${y}px`);
    card.style.setProperty('--ry', `${((x / rect.width - 0.5) * 4.2).toFixed(2)}deg`);
    card.style.setProperty('--rx', `${((0.5 - y / rect.height) * 3.4).toFixed(2)}deg`);
  };

  const resetCardTilt = () => {
    const card = cardRef.current;
    if (!card) return;
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{
        opacity: 0,
        height: 0,
        scale: 0.95,
        filter: 'blur(8px)',
        transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] },
      }}
      transition={{
        layout: { type: 'spring', stiffness: 320, damping: 32 },
        opacity: { duration: 0.28, ease: 'easeOut' },
        y: { duration: 0.28, ease: 'easeOut' },
      }}
      className="repo-swipe-wrap"
    >
      <div className="repo-swipe">
        <div className={`repo-swipe__tray ${swipeOpen ? 'is-open' : ''}`} aria-hidden={!swipeOpen}>
          <button
            type="button"
            className="swipe-action swipe-action--copy"
            tabIndex={swipeOpen ? 0 : -1}
            onClick={() => {
              void handleCopy();
              applySwipe(false);
            }}
          >
            <Copy size={18} aria-hidden="true" />
            <span>Copy URL</span>
          </button>
          <a
            className="swipe-action swipe-action--open"
            href={repo.html_url}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={swipeOpen ? 0 : -1}
            onClick={() => applySwipe(false)}
          >
            <BrandIcon id="github" className="h-[18px] w-[18px]" />
            <span>Open repo</span>
          </a>
          <button
            type="button"
            className="swipe-action swipe-action--hide"
            tabIndex={swipeOpen ? 0 : -1}
            onClick={() => {
              applySwipe(false);
              onHide(repo);
            }}
          >
            <EyeOff size={18} aria-hidden="true" />
            <span>Hide</span>
          </button>
        </div>

        <motion.div
          className="repo-swipe__front"
          style={{ x: swipeX, touchAction: 'pan-y' }}
          drag="x"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ left: -TRAY_WIDTH, right: 0 }}
          dragElastic={0.06}
          dragMomentum={false}
          dragDirectionLock
          onPointerDown={onFrontPointerDown}
          onDragStart={() => preview.hide()}
          onDragEnd={onDragEnd}
          whileDrag={{ scale: 1.018 }}
          transition={SPRING}
        >
          <div
            ref={cardRef}
            className="repo-card glass specular"
            data-repo={repo.name}
            onPointerMove={onCardPointerMove}
            onPointerLeave={resetCardTilt}
          >
            <div className="repo-card__media-pad">
              <RippleSurface className="repo-card__media">
                <RepoCover repo={repo} index={index} />
              </RippleSurface>
            </div>

            <div className="repo-card__content">
              <div className="repo-card__topline">
                <span className="repo-card__number">
                  {String(index + 1).padStart(2, '0')} / {repo.default_branch}
                </span>
                <div className="repo-card__badges">
                  {repo.archived ? <span className="mini-badge glass-chip">Archived</span> : null}
                  {repo.fork ? <span className="mini-badge glass-chip">Fork</span> : null}
                </div>
              </div>

              <h3 className="repo-card__title">
                <a
                  href={repo.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="repo-card__link"
                  aria-label={`${repo.name} on GitHub (opens in a new tab)`}
                  onClick={guardAnchor}
                  onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse' && !swipeOpenRef.current) {
                      preview.show(repo, event.clientX, event.clientY);
                    }
                  }}
                  onPointerMove={(event) => {
                    if (event.pointerType === 'mouse') preview.move(event.clientX, event.clientY);
                  }}
                  onPointerLeave={() => preview.hide()}
                >
                  {repo.name}
                </a>
              </h3>

              <p className={`repo-card__desc ${!repo.description ? 'is-empty' : ''}`}>{description}</p>

              {repo.topics.length > 0 ? (
                <div className="repo-card__topics">
                  {repo.topics.slice(0, 4).map((topic) => (
                    <span key={topic} className="repo-topic glass-chip">
                      <DecodeText text={topic} trigger="hover" duration={320} />
                    </span>
                  ))}
                  {repo.topics.length > 4 ? (
                    <span className="repo-topic repo-topic--more glass-chip">
                      +{repo.topics.length - 4}
                    </span>
                  ) : null}
                </div>
              ) : null}

              <div className="repo-card__meta">
                <span className="repo-meta">
                  <span
                    className="lang-dot"
                    style={{ background: languageColor(repo.language) }}
                    aria-hidden="true"
                  />
                  {repo.language ?? 'No language'}
                </span>
                <span className="repo-meta" title={`${repo.stargazers_count} stars`}>
                  <Star size={14} aria-hidden="true" />
                  {formatNumber(repo.stargazers_count)}
                </span>
                <span className="repo-meta" title={`${repo.forks_count} forks`}>
                  <GitFork size={14} aria-hidden="true" />
                  {formatNumber(repo.forks_count)}
                </span>
                <span className="repo-meta" title={`Last push ${formatDate(updatedAt)}`}>
                  <Clock size={14} aria-hidden="true" />
                  Updated {formatDate(updatedAt)}
                </span>
              </div>

              <div className="repo-card__actions">
                <a
                  className="btn btn--glass btn--sm repo-card__primary-action"
                  href={repo.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={guardAnchor}
                >
                  <BrandIcon id="github" className="h-[16px] w-[16px]" />
                  View repo
                  <ArrowUpRight size={15} aria-hidden="true" className="btn__arrow" />
                </a>
                {homepage ? (
                  <a
                    className="btn btn--ghost btn--sm"
                    href={homepage}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={guardAnchor}
                  >
                    <Globe size={15} aria-hidden="true" />
                    Live site
                    <ArrowUpRight size={14} aria-hidden="true" className="btn__arrow" />
                  </a>
                ) : null}
                <div className="repo-card__icon-actions">
                  <button
                    type="button"
                    className={`icon-btn glass ${copied ? 'is-copied' : ''}`}
                    onClick={() => void handleCopy()}
                    aria-label={copied ? `Copied ${repo.name} URL` : `Copy ${repo.name} URL`}
                    title="Copy repository URL"
                  >
                    <span className="icon-swap" aria-hidden="true">
                      <Copy size={17} className={`icon-layer ${copied ? 'is-out' : 'is-in'}`} />
                      <span className={`icon-layer ${copied ? 'is-in' : 'is-out'}`}>
                        {copied ? <CheckmarkDraw key={copyCount} size={19} /> : null}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn glass"
                    onClick={() => onHide(repo)}
                    aria-label={`Hide ${repo.name} locally`}
                    title="Hide locally on this device"
                  >
                    <EyeOff size={17} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <span className="repo-card__glare" aria-hidden="true" />
          </div>
        </motion.div>
      </div>
    </motion.article>
  );
}
