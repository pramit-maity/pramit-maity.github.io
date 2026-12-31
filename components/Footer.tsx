'use client';

import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowUp } from 'lucide-react';
import type { PortfolioData } from '@/lib/types';
import { formatDateTimeUtc, initialsFromName } from '@/lib/format';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { BrandIcon } from '@/components/ui/BrandIcon';

const FOOTER_LINKS = [
  { href: '#about', label: 'About' },
  { href: '#work', label: 'Work' },
  { href: '#carousel', label: 'Carousel' },
  { href: '#helix', label: 'Helix' },
  { href: '#contact', label: 'Contact' },
];

export function Footer({ data }: { data: PortfolioData }) {
  const reduced = usePrefersReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleY = useTransform(scrollYProgress, [0.96, 1], [1, 1.018]);
  const scaleX = useTransform(scrollYProgress, [0.96, 1], [1, 0.994]);

  const displayName = data.profile?.name || data.profile?.login || `@${data.username}`;
  const roleLine = data.readme.tagline || data.readme.role || `@${data.username} on GitHub`;
  const year = new Date().getFullYear();
  const initials = initialsFromName(data.profile?.name || data.username);

  return (
    <footer className="site-footer">
      <div className="container">
        <motion.div
          className="footer-panel glass panel-lg"
          style={reduced ? undefined : { scaleY, scaleX }}
        >
          <div className="footer-panel__top">
            <div className="footer-brand">
              <a href="#top" className="footer-brand__mark glass-soft" aria-label="Back to top">
                {initials}
              </a>
              <div>
                <p className="footer-brand__name">{displayName}</p>
                <p className="footer-brand__role">{roleLine}</p>
              </div>
            </div>

            <nav className="footer-nav" aria-label="Footer navigation">
              {FOOTER_LINKS.map((link) => (
                <a key={link.href} href={link.href} className="footer-nav__link glass-chip">
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="footer-links">
              <p className="eyebrow">Verified links</p>
              <div className="footer-links__list">
                {data.socials.map((link) => (
                  <a
                    key={`${link.id}-${link.url}`}
                    href={link.url}
                    className="footer-link glass-chip"
                    {...(link.url.startsWith('mailto:')
                      ? {}
                      : { target: '_blank', rel: 'noopener noreferrer' })}
                  >
                    <BrandIcon id={link.id} className="h-[14px] w-[14px]" />
                    {link.label}
                  </a>
                ))}
                {data.socials.length === 0 ? (
                  <span className="footer-link footer-link--empty glass-chip">
                    No verified links found
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="footer-panel__bottom">
            <p>
              © {year} {displayName}. Data synced from GitHub · {formatDateTimeUtc(data.fetchedAt)}
            </p>
            <p className="footer-tech">Built with Next.js · Motion · GSAP · Three.js</p>
            <a href="#top" className="footer-top glass-chip">
              Back to top
              <ArrowUp size={14} aria-hidden="true" />
            </a>
          </div>
        </motion.div>
      </div>
    </footer>
  );
}
