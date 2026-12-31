'use client';

import { Boxes, GitFork, Star, Users } from 'lucide-react';
import type { PortfolioStats } from '@/lib/types';
import { formatDateTimeUtc } from '@/lib/format';
import { Odometer } from '@/components/ui/Odometer';
import { ScrollReveal } from '@/components/ui/ScrollReveal';

interface StatsStripProps {
  stats: PortfolioStats;
  fetchedAt: string;
}

export function StatsStrip({ stats, fetchedAt }: StatsStripProps) {
  const items = [
    {
      label: 'Public repositories',
      sub: 'From the GitHub profile',
      value: stats.publicRepos,
      icon: Boxes,
      accent: 'violet',
    },
    {
      label: 'Stars',
      sub: 'Across public repositories',
      value: stats.stars,
      icon: Star,
      accent: 'amber',
    },
    {
      label: 'Followers',
      sub: 'From the GitHub profile',
      value: stats.followers,
      icon: Users,
      accent: 'cyan',
    },
    {
      label: 'Forks',
      sub: 'Across public repositories',
      value: stats.forks,
      icon: GitFork,
      accent: 'coral',
    },
  ];

  return (
    <section className="stats-section" aria-label="Live GitHub statistics">
      <div className="container">
        <ScrollReveal variant="wipe-up" className="stats-panel glass panel-lg">
          <div className="stats-panel__head">
            <span className="eyebrow glass-chip">
              <span className="status-dot" aria-hidden="true" />
              Live GitHub counters
            </span>
            <span className="stats-panel__sync">Synced {formatDateTimeUtc(fetchedAt)}</span>
          </div>
          <div className="stats-grid">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className={`stat-tile glass-soft stat-tile--${item.accent}`}>
                  <div className="stat-tile__top">
                    <span className="stat-tile__icon" aria-hidden="true">
                      <Icon size={19} strokeWidth={2} />
                    </span>
                    <span className="stat-tile__index" aria-hidden="true">
                      {item.label.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <div className="stat-tile__value">
                    <Odometer value={item.value} label={item.label} />
                  </div>
                  <p className="stat-tile__label">{item.label}</p>
                  <p className="stat-tile__sub">{item.sub}</p>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
