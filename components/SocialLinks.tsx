import { ArrowUpRight } from 'lucide-react';
import type { SocialLink } from '@/lib/types';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { displayHost } from '@/lib/format';

export function socialLinkAttrs(link: SocialLink) {
  if (link.url.startsWith('mailto:')) {
    return { href: link.url };
  }
  return { href: link.url, target: '_blank' as const, rel: 'noopener noreferrer' };
}

interface SocialIconLinksProps {
  links: SocialLink[];
  className?: string;
  compact?: boolean;
}

export function SocialIconLinks({ links, className = '', compact = false }: SocialIconLinksProps) {
  if (links.length === 0) return null;
  return (
    <div className={`social-row ${compact ? 'social-row--compact' : ''} ${className}`}>
      {links.map((link) => (
        <a
          key={`${link.id}-${link.url}`}
          className="icon-btn glass social-icon-btn"
          aria-label={`${link.label}${link.url.startsWith('mailto:') ? '' : ' (opens in a new tab)'}`}
          title={link.label}
          {...socialLinkAttrs(link)}
        >
          <BrandIcon id={link.id} className="h-[18px] w-[18px]" />
        </a>
      ))}
    </div>
  );
}

export function VerifiedLinkRow({ link }: { link: SocialLink }) {
  const isMail = link.url.startsWith('mailto:');
  const detail = isMail ? link.url.slice(7) : displayHost(link.url);
  return (
    <a className="verified-link glass-soft" {...socialLinkAttrs(link)}>
      <span className="verified-link__icon">
        <BrandIcon id={link.id} className="h-[19px] w-[19px]" />
      </span>
      <span className="verified-link__text">
        <span className="verified-link__label">{link.label}</span>
        <span className="verified-link__detail">{detail}</span>
      </span>
      <ArrowUpRight size={17} aria-hidden="true" className="verified-link__arrow" />
    </a>
  );
}
