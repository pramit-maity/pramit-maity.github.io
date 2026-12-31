'use client';

import { ArrowUpRight, Clock, Star } from 'lucide-react';
import type { GitHubRepo } from '@/lib/types';
import { formatDate, formatNumber } from '@/lib/format';
import { languageColor } from '@/lib/language-colors';
import { DecodeText } from '@/components/ui/DecodeText';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { RepoCover } from '@/components/RepoCover';

interface SpiralStaticProps {
  repos: GitHubRepo[];
  totalRepos: number;
  note?: string;
}

/** Static, accessible fallback for reduced motion or unavailable WebGL. */
export function SpiralStatic({ repos, totalRepos, note }: SpiralStaticProps) {
  return (
    <section id="helix" className="section spiral-fallback" aria-labelledby="helix-title">
      <div className="container">
        <ScrollReveal variant="wipe-up" className="section-heading">
          <div>
            <span className="kicker glass-chip">04 · Scroll helix</span>
            <h2 id="helix-title" className="section-title">
              <DecodeText text="Repositories in orbit" trigger="view" duration={680} />
            </h2>
          </div>
          <p className="section-note">
            {note ? `${note} ` : ''}
            Showing {repos.length} of {totalRepos} public repositories that include their own
            pictures in their README. Repositories without a relevant picture are skipped.
          </p>
        </ScrollReveal>

        <div className="spiral-fallback__grid">
          {repos.map((repo, index) => (
            <ScrollReveal
              key={repo.id}
              variant="rise"
              delay={Math.min(index * 0.03, 0.18)}
              className="spiral-fallback__cell"
            >
              <article className="spiral-fallback__card glass panel-sm">
                <div className="spiral-fallback__cover">
                  {repo.images[0] ? (
                    <img
                      src={repo.images[0].url}
                      alt={repo.images[0].caption}
                      loading="lazy"
                      decoding="async"
                      className="spiral-fallback__img"
                    />
                  ) : (
                    <RepoCover repo={repo} index={index} compact label={`Featured ${String(index + 1).padStart(2, '0')}`} />
                  )}
                </div>
                <div className="spiral-fallback__body">
                  <div className="repo-card__meta">
                    <span className="repo-meta">
                      <span
                        className="lang-dot"
                        style={{ background: languageColor(repo.language) }}
                        aria-hidden="true"
                      />
                      {repo.language ?? 'No language'}
                    </span>
                    <span className="repo-meta">
                      <Star size={14} aria-hidden="true" />
                      {formatNumber(repo.stargazers_count)}
                    </span>
                    <span className="repo-meta">
                      <Clock size={14} aria-hidden="true" />
                      {formatDate(repo.pushed_at || repo.updated_at)}
                    </span>
                  </div>
                  <h3 className="spiral-fallback__title">
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                      {repo.name}
                    </a>
                  </h3>
                  <p className="spiral-fallback__desc">
                    {repo.description || 'No description provided.'}
                  </p>
                  {repo.images[0] ? (
                    <p className="spiral-fallback__caption">
                      <span>In the picture</span>
                      {repo.images[0].caption}
                    </p>
                  ) : null}
                  <a
                    href={repo.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-btn spiral-fallback__link"
                  >
                    Open on GitHub
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                </div>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
