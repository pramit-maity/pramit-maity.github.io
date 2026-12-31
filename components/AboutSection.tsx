'use client';

import Image from 'next/image';
import { Building2, CalendarDays, Globe, MapPin, Sparkles } from 'lucide-react';
import { BrandIcon } from '@/components/ui/BrandIcon';
import type { PortfolioData } from '@/lib/types';
import { formatDate, safeExternalUrl } from '@/lib/format';
import { DecodeText } from '@/components/ui/DecodeText';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { AvatarFanOut } from '@/components/ui/AvatarFanOut';

const HIDDEN_FACT_LABELS = new Set(['Name', 'Location', 'Role']);

export function AboutSection({ data }: { data: PortfolioData }) {
  const { profile, readme } = data;
  if (!profile) return null;

  const displayName = profile.name || profile.login;
  const role = readme.role;
  const location = readme.location || profile.location;
  const visibleFacts = readme.facts.filter((fact) => !HIDDEN_FACT_LABELS.has(fact.label));
  const website = safeExternalUrl(profile.blog);
  const contributors = data.contributors;
  const hasMainContent = Boolean(profile.bio || visibleFacts.length > 0);

  return (
    <section id="about" className="section about" aria-labelledby="about-title">
      <div className="container">
        <ScrollReveal variant="wipe-up" className="section-heading">
          <div>
            <span className="kicker glass-chip">01 · About</span>
            <h2 id="about-title" className="section-title">
              <DecodeText text="About me" trigger="view" duration={680} />
            </h2>
          </div>
          <p className="section-note">
            Fetched live from the GitHub profile and profile README. Nothing is added by hand.
          </p>
        </ScrollReveal>

        <div className="about__grid">
          <ScrollReveal variant="wipe-up" className="about__main glass panel-lg">
            <div className="about__intro-chips">
              {role ? (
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
            </div>

            {profile.bio ? <p className="about__bio">{profile.bio}</p> : null}

            {visibleFacts.length > 0 ? (
              <dl className="about__facts">
                {visibleFacts.map((fact) => (
                  <div key={fact.label} className="about-fact glass-soft">
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {!hasMainContent ? (
              <p className="honest-empty glass-soft">
                No profile bio or README About section was found on GitHub.
              </p>
            ) : null}

            {readme.skills.length > 0 ? (
              <div className="about__skills glass-soft">
                <div className="about__skills-head">
                  <p className="eyebrow">Tech stack from README</p>
                  <span className="mono-tag">{readme.skills.length} groups</span>
                </div>
                <div className="skill-groups">
                  {readme.skills.map((group) => (
                    <div key={group.category} className="skill-group">
                      <p className="skill-group__title">{group.category}</p>
                      <div className="skill-group__items">
                        {group.items.map((item) => (
                          <span key={item} className="skill-chip glass-chip">
                            <DecodeText text={item} trigger="hover" duration={320} />
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </ScrollReveal>

          <ScrollReveal variant="wipe-up" delay={0.08} className="about__side glass panel-lg">
            <div className="about__identity">
              <span className="about__avatar glass-soft">
                <Image
                  src={profile.avatar_url}
                  alt={`${displayName} GitHub avatar`}
                  width={88}
                  height={88}
                  sizes="88px"
                  loading="lazy"
                  decoding="async"
                  className="about__avatar-image"
                />
              </span>
              <div className="about__identity-text">
                <p className="about__name">{displayName}</p>
                <a
                  href={profile.html_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="about__handle"
                >
                  <BrandIcon id="github" className="h-[14px] w-[14px]" />
                  @{profile.login}
                </a>
              </div>
            </div>

            <ul className="about__meta-list">
              {profile.company ? (
                <li className="about__meta-row">
                  <span className="about__meta-icon" aria-hidden="true">
                    <Building2 size={16} />
                  </span>
                  <span className="about__meta-key">Company</span>
                  <span className="about__meta-value">{profile.company}</span>
                </li>
              ) : null}
              {profile.location ? (
                <li className="about__meta-row">
                  <span className="about__meta-icon" aria-hidden="true">
                    <MapPin size={16} />
                  </span>
                  <span className="about__meta-key">Location</span>
                  <span className="about__meta-value">{profile.location}</span>
                </li>
              ) : null}
              {website ? (
                <li className="about__meta-row">
                  <span className="about__meta-icon" aria-hidden="true">
                    <Globe size={16} />
                  </span>
                  <span className="about__meta-key">Website</span>
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="about__meta-value about__meta-link"
                  >
                    {website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                  </a>
                </li>
              ) : null}
              {profile.created_at ? (
                <li className="about__meta-row">
                  <span className="about__meta-icon" aria-hidden="true">
                    <CalendarDays size={16} />
                  </span>
                  <span className="about__meta-key">On GitHub since</span>
                  <span className="about__meta-value">{formatDate(profile.created_at)}</span>
                </li>
              ) : null}
            </ul>

            {contributors.length > 0 ? (
              <div className="about__contributors glass-soft">
                <div className="about__contributors-head">
                  <p className="eyebrow">Public contributors</p>
                  <span className="mono-tag">{contributors.length}</span>
                </div>
                <AvatarFanOut contributors={contributors} />
                <p className="about__contributors-hint">
                  {contributors.length > 1
                    ? 'Hover or tap to fan out. Tap an avatar to open its GitHub profile.'
                    : 'Public GitHub avatar from the live API.'}
                </p>
              </div>
            ) : null}
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
