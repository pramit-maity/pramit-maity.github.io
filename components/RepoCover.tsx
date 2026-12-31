import type { CSSProperties } from 'react';
import type { GitHubRepo } from '@/lib/types';
import { languageColor, repoHue } from '@/lib/language-colors';

function repoMonogram(name: string): string {
  const parts = name.split(/[-_.\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

interface RepoCoverProps {
  repo: GitHubRepo;
  index: number;
  compact?: boolean;
  label?: string;
}

/**
 * Decorative project cover generated only from real repo fields (name,
 * language, default branch, list position). It is not a screenshot.
 */
export function RepoCover({ repo, index, compact = false, label }: RepoCoverProps) {
  const color = languageColor(repo.language);
  const hue = repoHue(repo.name);
  const monogram = repoMonogram(repo.name);
  const style = {
    '--repo-color': color,
    '--repo-hue': String(hue),
  } as CSSProperties;

  return (
    <div className={`repo-cover ${compact ? 'repo-cover--compact' : ''}`} style={style} aria-hidden="true">
      <span className="repo-cover__orb repo-cover__orb--a" />
      <span className="repo-cover__orb repo-cover__orb--b" />
      <span className="repo-cover__grid" />
      <span className="repo-cover__watermark">{monogram}</span>
      <div className="repo-cover__top">
        <span className="repo-cover__tag glass-chip">
          {label ?? `Repo ${String(index + 1).padStart(2, '0')}`}
        </span>
        <span className="repo-cover__branch glass-chip">{repo.default_branch}</span>
      </div>
      <div className="repo-cover__bottom">
        <span className="repo-cover__monogram glass-chip">{monogram}</span>
        <span className="repo-cover__lang glass-chip">
          <span className="lang-dot" style={{ background: color }} />
          {repo.language ?? 'No language'}
        </span>
      </div>
    </div>
  );
}
