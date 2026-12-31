import type {
  GitHubProfile,
  GitHubRepo,
  ReadmeData,
  ReadmeFact,
  RepoImage,
  SkillGroup,
  SocialKind,
  SocialLink,
} from './types';
import { safeExternalUrl } from './format';

interface DomainRule {
  domains: string[];
  id: string;
  label: string;
  kind: SocialKind;
}

const DOMAIN_RULES: DomainRule[] = [
  { domains: ['linkedin.com'], id: 'linkedin', label: 'LinkedIn', kind: 'social' },
  { domains: ['instagram.com'], id: 'instagram', label: 'Instagram', kind: 'social' },
  { domains: ['bsky.app'], id: 'bluesky', label: 'Bluesky', kind: 'social' },
  { domains: ['stackoverflow.com'], id: 'stackoverflow', label: 'Stack Overflow', kind: 'social' },
  { domains: ['codepen.io'], id: 'codepen', label: 'CodePen', kind: 'social' },
  { domains: ['x.com', 'twitter.com'], id: 'x', label: 'X', kind: 'social' },
  { domains: ['youtube.com', 'youtu.be'], id: 'youtube', label: 'YouTube', kind: 'social' },
  { domains: ['dev.to'], id: 'devto', label: 'DEV Community', kind: 'social' },
  { domains: ['medium.com'], id: 'medium', label: 'Medium', kind: 'social' },
  { domains: ['hashnode.com', 'hashnode.dev'], id: 'hashnode', label: 'Hashnode', kind: 'social' },
  { domains: ['dribbble.com'], id: 'dribbble', label: 'Dribbble', kind: 'social' },
  { domains: ['behance.net'], id: 'behance', label: 'Behance', kind: 'social' },
  { domains: ['facebook.com'], id: 'facebook', label: 'Facebook', kind: 'social' },
  { domains: ['threads.net'], id: 'threads', label: 'Threads', kind: 'social' },
  { domains: ['discord.gg', 'discord.com'], id: 'discord', label: 'Discord', kind: 'social' },
  { domains: ['t.me', 'telegram.me'], id: 'telegram', label: 'Telegram', kind: 'social' },
  { domains: ['gitlab.com'], id: 'gitlab', label: 'GitLab', kind: 'social' },
  { domains: ['huggingface.co'], id: 'huggingface', label: 'Hugging Face', kind: 'social' },
  { domains: ['kaggle.com'], id: 'kaggle', label: 'Kaggle', kind: 'social' },
  { domains: ['paypal.me', 'paypal.com'], id: 'paypal', label: 'PayPal', kind: 'support' },
  { domains: ['ko-fi.com'], id: 'kofi', label: 'Ko-fi', kind: 'support' },
  { domains: ['buymeacoffee.com'], id: 'buymeacoffee', label: 'Buy Me a Coffee', kind: 'support' },
];

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

function cleanUrlKey(url: string): string {
  return url.replace(/\/+$/, '').toLowerCase();
}

export function socialFromUrl(
  raw: string,
  username: string,
  source: SocialLink['source'],
): SocialLink | null {
  const value = raw.trim().replace(/&amp;/g, '&');

  if (/^mailto:/i.test(value)) {
    const address = decodeURIComponent(value.slice(7).split('?')[0] || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return null;
    return {
      id: 'email',
      label: 'Email',
      url: `mailto:${address}`,
      kind: 'contact',
      source,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  // README links are only accepted over HTTPS.
  if (parsed.protocol !== 'https:') return null;

  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

  if (hostMatches(host, 'github.com')) {
    const firstSegment = parsed.pathname.split('/').filter(Boolean)[0]?.toLowerCase();
    if (firstSegment !== username.toLowerCase()) return null;
    return {
      id: 'github',
      label: 'GitHub',
      url: `https://github.com/${username}`,
      kind: 'social',
      source,
    };
  }

  const rule = DOMAIN_RULES.find((item) => item.domains.some((domain) => hostMatches(host, domain)));
  if (!rule) return null;

  return {
    id: rule.id,
    label: rule.label,
    url: parsed.toString().replace(/\/$/, ''),
    kind: rule.kind,
    source,
  };
}

interface LinkCandidate {
  index: number;
  value: string;
}

function collectLinkCandidates(markdown: string): LinkCandidate[] {
  const candidates: LinkCandidate[] = [];
  const patterns: RegExp[] = [
    /href\s*=\s*["']([^"']+)["']/gi,
    /\]\(\s*((?:https?:\/\/|mailto:)[^)\s]+)\s*(?:"[^"]*")?\)/gi,
    /<((?:https?:\/\/|mailto:)[^>\s]+)>/gi,
    /(?:^|[\s(])((?:https?:\/\/|mailto:)[^\s<>()"'\]]+)/gim,
  ];

  for (const pattern of patterns) {
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(markdown)) !== null) {
      const value = match[1].replace(/[.,;:]+$/, '');
      candidates.push({ index: match.index, value });
    }
  }

  return candidates.sort((a, b) => a.index - b.index);
}

export function extractSocialLinks(
  markdown: string,
  username: string,
  source: SocialLink['source'] = 'readme',
): SocialLink[] {
  const seen = new Set<string>();
  const links: SocialLink[] = [];

  for (const candidate of collectLinkCandidates(markdown)) {
    const link = socialFromUrl(candidate.value, username, source);
    if (!link) continue;
    const key = cleanUrlKey(link.url);
    if (seen.has(key)) continue;
    seen.add(key);
    links.push(link);
  }

  return links;
}

function cleanHeading(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/&nbsp;?/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/^[\s#>*_`~◈•·—–-]+|[\s#*_`~◈•·—–-]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const FACT_LABELS: Record<string, string> = {
  name: 'Name',
  location: 'Location',
  role: 'Role',
  building: 'Building',
  learning: 'Learning',
  collab: 'Collaboration',
  collaboration: 'Collaboration',
  'ask me': 'Ask me about',
  'ask me about': 'Ask me about',
  'fun fact': 'Fun fact',
};

function cleanFactLabel(raw: string): string {
  const label = raw
    .replace(/[^\p{L}\p{N}\s&+./-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return FACT_LABELS[label] ?? label.replace(/\b\w/g, (char) => char.toUpperCase());
}

function cleanFactValue(raw: string): string {
  return raw
    .replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function parseYamlFacts(block: string): ReadmeFact[] {
  const facts: ReadmeFact[] = [];
  let current: ReadmeFact | null = null;

  for (const line of block.split('\n')) {
    const match = line.match(/^\s*([^:\n#]+?)\s*:\s*(.*)$/);
    if (match) {
      const label = cleanFactLabel(match[1]);
      const value = cleanFactValue(match[2]);
      if (!label) continue;
      current = { label, value };
      facts.push(current);
      continue;
    }
    if (current && line.trim() && !line.trim().startsWith('#')) {
      current.value = cleanFactValue(current.value ? `${current.value} ${line}` : line);
    }
  }

  return facts.filter((fact) => fact.value.length > 0);
}

function extractBadgeLabels(block: string): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  const badgePattern = /img\.shields\.io\/badge\/([^"'\s)?#]+)/gi;
  let match: RegExpExecArray | null;

  while ((match = badgePattern.exec(block)) !== null) {
    const parts = match[1].split('-');
    if (parts.length > 1 && /^[0-9a-f]{3,8}$/i.test(parts[parts.length - 1])) {
      parts.pop();
    }
    let label = parts.join('-');
    label = label.replace(/--/g, '-').replace(/__/g, '_');
    try {
      label = decodeURIComponent(label);
    } catch {
      // Keep the raw label if it is not valid percent-encoding.
    }
    label = label.replace(/\s+/g, ' ').trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    labels.push(label);
  }

  return labels;
}

function extractTagline(markdown: string): string | null {
  const pattern = /capsule-render\.vercel\.app\/api\?[^"'\s)]*?[?&]desc=([^&"'\s)]+)/i;
  const match = markdown.match(pattern);
  if (!match) return null;
  let value = match[1];
  try {
    value = decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    value = value.replace(/\+/g, ' ');
  }
  value = value.replace(/\s+/g, ' ').trim();
  return value.length >= 2 && value.length <= 140 ? value : null;
}

interface RawSection {
  level: number;
  title: string;
  lines: string[];
}

function splitSections(markdown: string): RawSection[] {
  const sections: RawSection[] = [];
  let current: RawSection | null = null;
  let inFence = false;

  for (const line of markdown.split('\n')) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence) {
      const heading = line.match(/^(#{2,4})\s+(.+?)\s*$/);
      if (heading) {
        const title = cleanHeading(heading[2]);
        current = { level: heading[1].length, title, lines: [] };
        sections.push(current);
        continue;
      }
    }
    current?.lines.push(line);
  }

  return sections;
}

const NON_SKILL_SECTION = /about|connect|support|stats|troph|activity|contribut|quote|contact|social/i;

export function emptyReadme(): ReadmeData {
  return {
    exists: false,
    sourceUrl: null,
    branch: null,
    tagline: null,
    role: null,
    location: null,
    facts: [],
    skills: [],
    socials: [],
  };
}

export function parseReadme(
  markdown: string,
  username: string,
  meta: { sourceUrl: string; branch: 'main' | 'master' },
): ReadmeData {
  const sections = splitSections(markdown);

  const aboutSection = sections.find((section) => /^about(\s+me)?$/i.test(section.title));
  let facts: ReadmeFact[] = [];
  if (aboutSection) {
    const aboutText = aboutSection.lines.join('\n');
    const yamlBlock = aboutText.match(/```(?:ya?ml)?\s*\n([\s\S]*?)```/i);
    if (yamlBlock) facts = parseYamlFacts(yamlBlock[1]);
  }

  const skills: SkillGroup[] = [];
  for (const section of sections) {
    if (section.level < 3) continue;
    if (NON_SKILL_SECTION.test(section.title)) continue;
    const items = extractBadgeLabels(section.lines.join('\n'));
    if (items.length === 0) continue;
    if (skills.some((group) => group.category.toLowerCase() === section.title.toLowerCase())) continue;
    skills.push({ category: section.title, items });
  }

  const role = facts.find((fact) => fact.label === 'Role')?.value ?? null;
  const location = facts.find((fact) => fact.label === 'Location')?.value ?? null;

  return {
    exists: true,
    sourceUrl: meta.sourceUrl,
    branch: meta.branch,
    tagline: extractTagline(markdown),
    role,
    location,
    facts,
    skills,
    socials: extractSocialLinks(markdown, username, 'readme'),
  };
}

/** Add live profile links from the GitHub API and deduplicate against README links. */
export function mergeSocialLinks(readmeLinks: SocialLink[], profile: GitHubProfile | null): SocialLink[] {
  const links = [...readmeLinks];
  const seen = new Set(links.map((link) => cleanUrlKey(link.url)));
  const add = (link: SocialLink | null) => {
    if (!link) return;
    const key = cleanUrlKey(link.url);
    if (seen.has(key)) return;
    seen.add(key);
    links.push(link);
  };

  if (profile) {
    add({
      id: 'github',
      label: 'GitHub',
      url: profile.html_url,
      kind: 'social',
      source: 'profile',
    });
    if (profile.blog) {
      const blogUrl = safeExternalUrl(profile.blog);
      if (blogUrl) {
        const httpsUrl = blogUrl.startsWith('http://') ? `https://${blogUrl.slice(7)}` : blogUrl;
        add({
          id: 'website',
          label: 'Website',
          url: httpsUrl.replace(/\/$/, ''),
          kind: 'contact',
          source: 'profile',
        });
      }
    }
    if (profile.email) {
      add({
        id: 'email',
        label: 'Email',
        url: `mailto:${profile.email}`,
        kind: 'contact',
        source: 'profile',
      });
    }
    if (profile.twitter_username) {
      add({
        id: 'x',
        label: 'X',
        url: `https://x.com/${profile.twitter_username}`,
        kind: 'social',
        source: 'profile',
      });
    }
  }

  return links;
}

const REPO_IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg|avif)$/i;
const REPO_IMAGE_SKIP =
  /shields\.io|badge|visitor|streak|trophy|github-readme|readme-typing|komarev|skillicons|icons8|flagcdn|giphy|media\.giphy|img\.youtube|ytimg|opengraph|social-preview|star-history|github-profile|metrics|wakatime|spotify|snake|activity-graph|capsule-render|contributor-stats/i;

function cleanImageAlt(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveRepoImageUrl(raw: string, repo: Pick<GitHubRepo, 'full_name' | 'default_branch'>): string | null {
  const value = raw.trim().replace(/&amp;/g, '&');
  if (!value || value.startsWith('data:')) return null;

  if (/^(https?:)?\/\//i.test(value)) {
    let parsed: URL;
    try {
      parsed = new URL(value.startsWith('//') ? `https:${value}` : value);
    } catch {
      return null;
    }
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    // Only accept pictures that live inside this repository.
    if (host !== 'raw.githubusercontent.com') return null;
    const expectedPrefix = `/${repo.full_name.toLowerCase()}/${repo.default_branch.toLowerCase()}/`;
    if (!parsed.pathname.toLowerCase().startsWith(expectedPrefix)) return null;
    const cleanPath = parsed.pathname.split('/').map((segment, index) => (index < 4 ? segment : encodeURIComponent(decodeURIComponent(segment)))).join('/');
    return `${parsed.origin}${cleanPath}`;
  }

  const relative = value.replace(/^<|>$/g, '').replace(/^[./]+/, '').split(/[?#]/)[0];
  if (!relative || !REPO_IMAGE_EXT.test(relative)) return null;
  try {
    const encoded = relative
      .split('/')
      .filter(Boolean)
      .map((segment) => encodeURIComponent(decodeURIComponent(segment)))
      .join('/');
    return `https://raw.githubusercontent.com/${repo.full_name}/${repo.default_branch}/${encoded}`;
  } catch {
    return null;
  }
}

/**
 * Extract verified pictures (and the README's own alt text describing each
 * picture) from a repository's README. Badges, external art and trackers are
 * excluded, and only files that belong to the repository are kept.
 */
export function extractRepoImages(
  markdown: string,
  repo: Pick<GitHubRepo, 'full_name' | 'default_branch'>,
): RepoImage[] {
  const found: Array<{ index: number; image: RepoImage }> = [];
  const pattern = /!\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+["'][^"']*["'])?\s*\)|<img\b[^>]*>/gi;
  const seen = new Set<string>();
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(markdown)) !== null) {
    let rawUrl = '';
    let alt = '';

    if (match[2] !== undefined) {
      rawUrl = match[2];
      alt = cleanImageAlt(match[1] || '');
    } else {
      const tag = match[0];
      const srcMatch = tag.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
      const altMatch = tag.match(/\balt\s*=\s*["']([^"']*)["']/i);
      rawUrl = srcMatch?.[1] ?? '';
      alt = cleanImageAlt(altMatch?.[1] ?? '');
    }

    if (!rawUrl) continue;
    if (REPO_IMAGE_SKIP.test(rawUrl) || REPO_IMAGE_SKIP.test(alt)) continue;
    const url = resolveRepoImageUrl(rawUrl, repo);
    if (!url) continue;
    const key = url.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    found.push({
      index: match.index,
      image: {
        url,
        alt,
        caption: alt || 'Picture included in the repository README',
      },
    });
  }

  // Real screenshots and rendered examples come first; SVG diagrams come after them.
  const isRaster = (image: RepoImage) => /\.(png|jpe?g|webp|gif|avif)(?:$|[?#])/i.test(image.url);
  return found
    .sort((a, b) => Number(isRaster(b.image)) - Number(isRaster(a.image)) || a.index - b.index)
    .map((item) => item.image)
    .slice(0, 4);
}

export function contactEmailFromLinks(links: SocialLink[]): string | null {
  const emailLink = links.find((link) => link.url.startsWith('mailto:'));
  return emailLink ? emailLink.url.slice(7) : null;
}
