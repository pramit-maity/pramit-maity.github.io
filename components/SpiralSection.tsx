'use client';

import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import type { GitHubRepo } from '@/lib/types';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { SpiralStatic } from '@/components/SpiralFallback';

const MAX_SPIRAL_ITEMS = 24;

const SpiralScene = dynamic(() => import('./SpiralScene').then((mod) => mod.SpiralScene), {
  ssr: false,
  loading: () => <SpiralLoading />,
});

function updatedTime(repo: GitHubRepo): number {
  return new Date(repo.updated_at || repo.pushed_at).getTime() || 0;
}

function SpiralLoading() {
  return (
    <section id="helix" className="spiral-scroll spiral-scroll--loading" aria-busy="true" aria-label="Loading scroll helix">
      <div className="spiral-sticky">
        <div className="container spiral-loading__hud">
          <span className="glass-skeleton spiral-loading__pill" />
          <span className="glass-skeleton spiral-loading__title" />
        </div>
        <div className="spiral-loading__card glass">
          <span className="glass-skeleton spiral-loading__media" />
          <span className="glass-skeleton spiral-loading__line spiral-loading__line--lg" />
          <span className="glass-skeleton spiral-loading__line" />
          <span className="glass-skeleton spiral-loading__line spiral-loading__line--sm" />
        </div>
        <div className="container spiral-loading__footer">
          <span className="glass-skeleton spiral-loading__bar" />
        </div>
      </div>
    </section>
  );
}

export function SpiralSection({ repos }: { repos: GitHubRepo[] }) {
  const reduced = usePrefersReducedMotion();
  // Only repositories that contain their own verified pictures in their README
  // enter the helix. Repositories without pictures are skipped, never filled in.
  const featured = useMemo(
    () =>
      [...repos]
        .filter((repo) => repo.images.length > 0)
        .sort(
          (a, b) =>
            b.stargazers_count - a.stargazers_count ||
            updatedTime(b) - updatedTime(a) ||
            a.name.localeCompare(b.name),
        )
        .slice(0, MAX_SPIRAL_ITEMS),
    [repos],
  );
  const skippedCount = useMemo(
    () => repos.filter((repo) => repo.images.length === 0).length,
    [repos],
  );

  if (featured.length === 0) {
    return (
      <section id="helix" className="section" aria-labelledby="helix-title">
        <div className="container">
          <div className="glass panel-lg empty-state">
            <span className="kicker glass-chip">04 · Scroll helix</span>
            <h2 id="helix-title" className="section-title">
              Repositories in orbit
            </h2>
            <p>
              No public repository includes its own picture in its README yet, so the helix is
              empty. Repositories without a relevant picture are skipped, never filled in by hand.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (reduced) {
    return (
      <SpiralStatic
        repos={featured}
        totalRepos={repos.length}
        note="Static list shown because reduced motion is enabled."
      />
    );
  }

  return (
    <SpiralScene
      repos={featured}
      totalRepos={repos.length}
      skippedCount={skippedCount}
    />
  );
}
