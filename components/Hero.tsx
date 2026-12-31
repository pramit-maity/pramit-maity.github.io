'use client';

import {
  ArrowDown,
  ArrowRight,
  CircleAlert,
  MapPin,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { PortfolioData, PortfolioStats } from '@/lib/types';
import { formatNumber, initialsFromName } from '@/lib/format';
import { DecodeText } from '@/components/ui/DecodeText';
import { HalftoneAvatar } from '@/components/ui/HalftoneAvatar';
import { Magnetic } from '@/components/ui/Magnetic';
import { BrandIcon } from '@/components/ui/BrandIcon';

interface HeroProps {
  data: PortfolioData;
  stats: PortfolioStats;
  onRefresh: () => void;
  refreshing: boolean;
}

function lowerFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

export function Hero({ data, stats, onRefresh, refreshing }: HeroProps) {
  const { profile, readme } = data;

  if (!profile) {
    return (
      <section id="top" className="hero" aria-labelledby="hero-title">
        <div className="container">
          <div className="hero__card glass panel-lg hero__card--empty">
            <span className="eyebrow glass-chip">
              <CircleAlert size={14} aria-hidden="true" /> GitHub data unavailable
            </span>
            <h1 id="hero-title" className="hero__name hero__name--empty">
              Live profile could not load
            </h1>
            <p className="hero__summary">
              {data.error ||
                `The GitHub profile for @${data.username} could not be loaded. No fallback content is shown.`}
            </p>
            <Magnetic variant="primary" onClick={onRefresh} disabled={refreshing}>
              <RefreshCw size={17} className={refreshing ? 'spin' : ''} aria-hidden="true" />
              {refreshing ? 'Trying again…' : 'Try again'}
            </Magnetic>
          </div>
        </div>
      </section>
    );
  }

  const displayName = profile.name || profile.login;
  const role = readme.role;
  const location = readme.location || profile.location;
  const building = readme.facts.find((fact) => fact.label === 'Building')?.value || null;
  const subtitle = readme.tagline || role;
  const summary = profile.bio || (building ? `Building ${lowerFirst(building)}.` : null);
  const joinedYear = profile.created_at ? new Date(profile.created_at).getUTCFullYear() : null;
  const initials = initialsFromName(displayName);
  const showRoleChip = Boolean(role && readme.tagline);

  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="container">
        <div className="hero__card glass panel-lg">
          <div className="hero__copy">
            <div className="hero__eyebrow-row">
              <span className="eyebrow glass-chip">
                <span className="status-dot" aria-hidden="true" />
                Live from GitHub
              </span>
              <span className="mono-tag">@{profile.login}</span>
            </div>

            <DecodeText
              as="h1"
              id="hero-title"
              text={displayName}
              trigger="mount"
              duration={900}
              delay={140}
              className="hero__name"
            />

            {subtitle ? (
              <DecodeText
                as="p"
                text={subtitle}
                trigger="view"
                duration={700}
                delay={0}
                className="hero__tagline"
              />
            ) : null}

            {summary ? <p className="hero__summary">{summary}</p> : null}

            <div className="hero__meta">
              {showRoleChip && role ? (
                <span className="meta-pill glass-chip">
                  <Sparkles size={14} aria-hidden="true" />
                  {role}
                </span>
              ) : null}
              {location ? (
                <span className="meta-pill glass-chip">
                  <MapPin size={14} aria-hidden="true" />
                  {location}
                </span>
              ) : null}
              {profile.hireable ? (
                <span className="meta-pill glass-chip meta-pill--open">
                  <span className="status-dot status-dot--mint" aria-hidden="true" />
                  Open to work
                </span>
              ) : null}
            </div>

            <div className="hero__ctas">
              <Magnetic href="#work" variant="primary" className="btn--lg">
                Explore repositories
                <ArrowRight size={18} aria-hidden="true" className="btn__arrow" />
              </Magnetic>
              <Magnetic href={profile.html_url} variant="glass" external className="btn--lg">
                <BrandIcon id="github" className="h-[18px] w-[18px]" />
                GitHub profile
              </Magnetic>
            </div>
          </div>

          <div className="hero__visual-wrap">
            <div className="hero__visual glass">
              <div className="hero__visual-glow" aria-hidden="true" />
              <div className="hero__visual-top">
                <span className="glass-chip mono-tag">Avatar · halftone shader</span>
                <span className="glass-chip mono-tag">{initials}</span>
              </div>
              <div className="hero__halftone-frame">
                <HalftoneAvatar
                  src={profile.avatar_url}
                  alt={`${displayName}'s GitHub avatar rendered as an interactive halftone dot matrix`}
                />
              </div>
              <div className="hero__visual-bottom glass-chip">
                <span>{formatNumber(stats.publicRepos)} public repositories</span>
                {joinedYear ? (
                  <>
                    <span className="dot-sep" aria-hidden="true" />
                    <span>Joined GitHub in {joinedYear}</span>
                  </>
                ) : null}
              </div>
            </div>
            <p className="hero__hint">
              <span className="hero__hint-dot" aria-hidden="true" />
              Move over the halftone to stir the water · click for a bigger wave
            </p>
          </div>
        </div>

        <a href="#about" className="hero__scroll glass-chip" aria-label="Scroll to About me">
          <span>Scroll to explore</span>
          <ArrowDown size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
