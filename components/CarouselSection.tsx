'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock, Star } from 'lucide-react';
import type { GitHubRepo } from '@/lib/types';
import { formatDate, formatNumber } from '@/lib/format';
import { languageColor } from '@/lib/language-colors';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { DecodeText } from '@/components/ui/DecodeText';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { RepoCover } from '@/components/RepoCover';
import { useRepoPreview } from '@/components/providers/RepoPreviewProvider';

const MAX_ITEMS = 9;

function updatedTime(repo: GitHubRepo): number {
  return new Date(repo.updated_at || repo.pushed_at).getTime() || 0;
}

function firstParagraph(text: string | null | undefined): string {
  const paragraph = (text ?? '').split(/\r?\n\s*\r?\n/)[0]?.replace(/\s+/g, ' ').trim();
  return paragraph || 'No description provided.';
}

function wrapDelta(value: number, count: number): number {
  const half = count / 2;
  return ((((value + half) % count) + count) % count) - half;
}

interface CarouselSectionProps {
  repos: GitHubRepo[];
}

export function CarouselSection({ repos }: CarouselSectionProps) {
  const reduced = usePrefersReducedMotion();
  const preview = useRepoPreview();
  const items = useMemo(
    () =>
      [...repos]
        .sort(
          (a, b) =>
            updatedTime(b) - updatedTime(a) ||
            b.stargazers_count - a.stargazers_count ||
            a.name.localeCompare(b.name),
        )
        .slice(0, MAX_ITEMS),
    [repos],
  );

  const n = items.length;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const positionRef = useRef(0);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startPos: number;
    lastX: number;
    lastT: number;
    velocity: number;
    moved: boolean;
  } | null>(null);

  const [stageWidth, setStageWidth] = useState(1100);
  const [position, setPosition] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [paused, setPaused] = useState(false);

  const setPos = useCallback((value: number | ((previous: number) => number)) => {
    setPosition((previous) => {
      const next = typeof value === 'function' ? value(previous) : value;
      positionRef.current = next;
      return next;
    });
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const update = () => {
      const width = stage.clientWidth;
      if (width > 0) setStageWidth(width);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [n]);

  const activeIndex = n > 0 ? ((Math.round(position) % n) + n) % n : 0;
  const activeRepo = items[activeIndex];

  const step = useCallback(
    (direction: number) => {
      if (n < 2) return;
      setPos(Math.round(positionRef.current) + direction);
    },
    [n, setPos],
  );

  const goToIndex = useCallback(
    (index: number) => {
      if (n === 0) return;
      const current = Math.round(positionRef.current);
      const currentMod = ((current % n) + n) % n;
      let diff = index - currentMod;
      if (diff > n / 2) diff -= n;
      if (diff < -n / 2) diff += n;
      setPos(current + diff);
    },
    [n, setPos],
  );

  useEffect(() => {
    if (reduced || n < 2 || dragging || paused) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setPos(Math.round(positionRef.current) + 1);
    }, 6400);
    return () => window.clearInterval(timer);
  }, [dragging, n, paused, reduced, setPos]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest('a, button')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startPos: positionRef.current,
      lastX: event.clientX,
      lastT: performance.now(),
      velocity: 0,
      moved: false,
    };
    preview.hide();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(dx) < 5) return;
      drag.moved = true;
      setDragging(true);
    }
    const stepPx = stageWidth < 640 ? 108 : 155;
    const now = performance.now();
    const dt = Math.max(1, now - drag.lastT);
    const deltaPx = event.clientX - drag.lastX;
    const deltaPos = -deltaPx / stepPx;
    drag.velocity = drag.velocity * 0.65 + (deltaPos / dt) * 0.35;
    drag.lastX = event.clientX;
    drag.lastT = now;
    setPos(drag.startPos - dx / stepPx);
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (!drag.moved) return;

    setDragging(false);
    const current = positionRef.current;
    let target = cancelled ? Math.round(current) : Math.round(current + drag.velocity * 180);
    const base = Math.round(drag.startPos);
    target = Math.max(base - 2, Math.min(base + 2, target));
    setPos(target);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture can already be released by the browser.
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      step(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      step(1);
    }
  };

  if (n === 0) {
    return (
      <section id="carousel" className="section carousel" aria-labelledby="carousel-title">
        <div className="container">
          <ScrollReveal variant="wipe-up" className="section-heading">
            <div>
              <span className="kicker glass-chip">03 · 3D carousel</span>
              <h2 id="carousel-title" className="section-title">
                <DecodeText text="Depth carousel" trigger="view" duration={680} />
              </h2>
            </div>
          </ScrollReveal>
          <div className="glass panel-lg empty-state">
            <h3>No repositories to show yet</h3>
            <p>The carousel uses the same live GitHub repository list as the grid above.</p>
          </div>
        </div>
      </section>
    );
  }

  const stepAngle = (Math.PI * 2) / n;
  const radius =
    stageWidth < 560
      ? Math.max(205, stageWidth * 0.6)
      : stageWidth < 900
        ? 365
        : Math.min(490, stageWidth * 0.4);

  return (
    <section id="carousel" className="section carousel" aria-labelledby="carousel-title">
      <div className="container">
        <ScrollReveal variant="wipe-up" className="section-heading">
          <div>
            <span className="kicker glass-chip">03 · 3D carousel</span>
            <h2 id="carousel-title" className="section-title">
              <DecodeText text="Depth carousel" trigger="view" duration={680} />
            </h2>
          </div>
          <p className="section-note">
            A curved-glass ring with real perspective depth. Drag it, swipe it, or use the arrow
            keys. Showing the latest {n} of {repos.length} public repositories.
          </p>
        </ScrollReveal>

        <ScrollReveal variant="scale" delay={0.04} className="carousel-panel glass panel-lg">
          <div
            ref={stageRef}
            className="carousel3d"
            role="region"
            aria-roledescription="carousel"
            aria-label="Repository depth carousel. Use left and right arrow keys to rotate."
            tabIndex={0}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(event) => finishDrag(event)}
            onPointerCancel={(event) => finishDrag(event, true)}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setPaused(true);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') setPaused(false);
            }}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
            }}
            style={{ touchAction: 'pan-y' }}
          >
            <div className="carousel3d__ambient" aria-hidden="true" />
            <div className={`carousel3d__stage ${dragging ? 'is-dragging' : ''}`}>
              {items.map((repo, index) => {
                const delta = wrapDelta(index - position, n);
                const abs = Math.abs(delta);
                const theta = delta * stepAngle;
                const x = Math.sin(theta) * radius;
                const z = (Math.cos(theta) - 1) * radius;
                const rotateY = theta * 0.62;
                const scale = Math.max(0.78, 1 - abs * 0.075);
                const opacity = Math.max(0.08, 1 - abs * 0.27);
                const blur = Math.min(2.6, abs * 1.1);
                const zIndex = 40 - Math.round(abs * 10);
                const isFront = abs < 0.55;
                const isReachable = abs < 2.9;
                const previewEnabled = isFront;

                return (
                  <article
                    key={repo.id}
                    className={`carousel-card glass ${isFront ? 'is-front' : ''}`}
                    aria-hidden={!isReachable}
                    style={{
                      transform: `translate3d(calc(-50% + ${x.toFixed(2)}px), -50%, ${z.toFixed(
                        2,
                      )}px) rotateY(${rotateY.toFixed(4)}rad) scale(${scale.toFixed(3)})`,
                      opacity,
                      filter: `blur(${blur.toFixed(2)}px)`,
                      zIndex,
                      visibility: abs > 3.1 ? 'hidden' : 'visible',
                      pointerEvents: isReachable ? 'auto' : 'none',
                    }}
                    onClick={(event) => {
                      if (!isFront && !(event.target as HTMLElement).closest('a, button')) {
                        goToIndex(index);
                      }
                    }}
                  >
                    <div className="carousel-card__media-pad">
                      <div className="carousel-card__media">
                        <RepoCover
                          repo={repo}
                          index={index}
                          compact
                          label={`Latest ${String(index + 1).padStart(2, '0')}`}
                        />
                      </div>
                    </div>
                    <div className="carousel-card__body">
                      <div className="carousel-card__meta">
                        <span className="repo-meta">
                          <span
                            className="lang-dot"
                            style={{ background: languageColor(repo.language) }}
                            aria-hidden="true"
                          />
                          {repo.language ?? 'No language'}
                        </span>
                        <span className="repo-meta">
                          <Star size={13} aria-hidden="true" />
                          {formatNumber(repo.stargazers_count)}
                        </span>
                      </div>

                      <h3 className="carousel-card__title">
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          tabIndex={isFront ? undefined : -1}
                          onClick={(event) => {
                            if (!isFront) {
                              event.preventDefault();
                              goToIndex(index);
                            }
                          }}
                          onPointerEnter={(event) => {
                            if (previewEnabled && event.pointerType === 'mouse') {
                              preview.show(repo, event.clientX, event.clientY);
                            }
                          }}
                          onPointerMove={(event) => {
                            if (previewEnabled && event.pointerType === 'mouse') {
                              preview.move(event.clientX, event.clientY);
                            }
                          }}
                          onPointerLeave={() => preview.hide()}
                        >
                          {repo.name}
                        </a>
                      </h3>

                      <p
                        className={`carousel-card__desc ${
                          !repo.description ? 'is-empty' : ''
                        }`}
                      >
                        {firstParagraph(repo.description)}
                      </p>

                      <div className="carousel-card__footer">
                        <span className="repo-meta">
                          <Clock size={13} aria-hidden="true" />
                          {formatDate(repo.pushed_at || repo.updated_at)}
                        </span>
                        <a
                          href={repo.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="carousel-card__open glass-chip"
                          tabIndex={isFront ? undefined : -1}
                          aria-label={`Open ${repo.name} on GitHub (opens in a new tab)`}
                          onClick={(event) => {
                            if (!isFront) {
                              event.preventDefault();
                              goToIndex(index);
                            }
                          }}
                        >
                          Open
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="carousel3d__controls">
            <button
              type="button"
              className="icon-btn glass icon-btn--lg"
              onClick={() => step(-1)}
              aria-label="Previous repository"
            >
              <ArrowLeft size={19} aria-hidden="true" />
            </button>

            <div className="carousel3d__current">
              <span className="mono-tag">
                {String(activeIndex + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              </span>
              <a
                href={activeRepo.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="carousel3d__current-name"
              >
                {activeRepo.name}
              </a>
            </div>

            <div className="carousel3d__dots" role="group" aria-label="Choose a repository">
              {items.map((repo, index) => (
                <button
                  key={repo.id}
                  type="button"
                  className={`carousel-dot ${index === activeIndex ? 'is-active' : ''}`}
                  aria-label={`Show ${repo.name}`}
                  aria-current={index === activeIndex ? 'true' : undefined}
                  onClick={() => goToIndex(index)}
                />
              ))}
            </div>

            <button
              type="button"
              className="icon-btn glass icon-btn--lg"
              onClick={() => step(1)}
              aria-label="Next repository"
            >
              <ArrowRight size={19} aria-hidden="true" />
            </button>
          </div>

          <p className="carousel3d__hint">
            <span className="hero__hint-dot" aria-hidden="true" />
            Drag the ring or swipe sideways · auto-rotates when idle
          </p>

          <ul className="sr-only">
            {items.map((repo) => (
              <li key={repo.id}>
                <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                  {repo.name} on GitHub
                </a>
              </li>
            ))}
          </ul>
        </ScrollReveal>
      </div>
    </section>
  );
}
