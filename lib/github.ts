import {
  GITHUB_CACHE_TAG,
  GITHUB_REVALIDATE_SECONDS,
  GITHUB_USERNAME,
  HIDDEN_REPOSITORIES,
} from './config';
import { mergeSocialLinks, emptyReadme, extractRepoImages, parseReadme } from './readme';
import type {
  Contributor,
  GitHubProfile,
  GitHubRepo,
  PortfolioData,
  PortfolioStats,
  ReadmeData,
  RepoImage,
} from './types';

const API_BASE = 'https://api.github.com';

interface FetchOptions {
  fresh?: boolean;
  revalidate?: number;
  allow404?: boolean;
}

interface FetchResult<T> {
  data: T | null;
  status: number;
  error?: string;
}

function githubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': `${GITHUB_USERNAME}-portfolio`,
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

function cacheOptions(fresh: boolean, revalidate?: number): RequestInit {
  if (fresh) return { cache: 'no-store' };
  return {
    next: {
      revalidate: revalidate ?? GITHUB_REVALIDATE_SECONDS,
      tags: [GITHUB_CACHE_TAG],
    },
  };
}

async function fetchJson<T>(
  url: string,
  { fresh = false, revalidate, allow404 = false }: FetchOptions = {},
): Promise<FetchResult<T>> {
  try {
    const response = await fetch(url, {
      headers: githubHeaders(),
      ...cacheOptions(fresh, revalidate),
    });

    if (response.status === 404 && allow404) {
      return { data: null, status: 404 };
    }

    if (!response.ok) {
      let message = `GitHub API responded with ${response.status}`;
      if (response.status === 403 || response.status === 429) {
        const remaining = response.headers.get('x-ratelimit-remaining');
        if (remaining === '0') {
          message = 'GitHub API rate limit reached. Add GITHUB_TOKEN for a higher limit.';
        }
      }
      if (response.status === 404) {
        message = `GitHub user "${GITHUB_USERNAME}" was not found.`;
      }
      return { data: null, status: response.status, error: message };
    }

    return { data: (await response.json()) as T, status: response.status };
  } catch {
    return {
      data: null,
      status: 0,
      error: 'Could not reach the GitHub API. Check the network connection and try again.',
    };
  }
}

async function fetchReadme(fresh: boolean): Promise<ReadmeData> {
  const branches: Array<'main' | 'master'> = ['main', 'master'];
  for (const branch of branches) {
    const url = `https://raw.githubusercontent.com/${GITHUB_USERNAME}/${GITHUB_USERNAME}/${branch}/README.md`;
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': `${GITHUB_USERNAME}-portfolio` },
        ...cacheOptions(fresh),
      });
      if (response.ok) {
        const markdown = await response.text();
        return parseReadme(markdown, GITHUB_USERNAME, { sourceUrl: url, branch });
      }
      if (response.status !== 404) continue;
    } catch {
      // A missing README is not fatal: profile fields still populate the page.
    }
  }
  return emptyReadme();
}

function selectProfile(raw: Record<string, unknown>): GitHubProfile {
  const str = (key: string): string | null => {
    const value = raw[key];
    return typeof value === 'string' && value.length > 0 ? value : null;
  };
  const num = (key: string): number => (typeof raw[key] === 'number' ? (raw[key] as number) : 0);
  return {
    login: str('login') || GITHUB_USERNAME,
    name: str('name'),
    avatar_url: str('avatar_url') || '',
    html_url: str('html_url') || `https://github.com/${GITHUB_USERNAME}`,
    bio: str('bio'),
    company: str('company'),
    blog: str('blog'),
    location: str('location'),
    email: str('email'),
    twitter_username: str('twitter_username'),
    hireable: typeof raw.hireable === 'boolean' ? raw.hireable : null,
    public_repos: num('public_repos'),
    public_gists: num('public_gists'),
    followers: num('followers'),
    following: num('following'),
    created_at: str('created_at') || '',
    updated_at: str('updated_at') || '',
  };
}

function selectRepo(raw: Record<string, unknown>): GitHubRepo {
  const str = (key: string): string | null => {
    const value = raw[key];
    return typeof value === 'string' && value.length > 0 ? value : null;
  };
  const bool = (key: string): boolean => raw[key] === true;
  const num = (key: string): number => (typeof raw[key] === 'number' ? (raw[key] as number) : 0);
  const ownerLogin =
    raw.owner && typeof raw.owner === 'object' && typeof (raw.owner as Record<string, unknown>).login === 'string'
      ? ((raw.owner as Record<string, unknown>).login as string)
      : GITHUB_USERNAME;
  const name = str('name') || '';
  return {
    id: num('id'),
    name,
    full_name: str('full_name') || `${ownerLogin}/${name}`,
    html_url: str('html_url') || `https://github.com/${ownerLogin}/${name}`,
    description: str('description'),
    homepage: str('homepage'),
    language: str('language'),
    stargazers_count: num('stargazers_count'),
    forks_count: num('forks_count'),
    watchers_count: num('watchers_count'),
    open_issues_count: num('open_issues_count'),
    topics: Array.isArray(raw.topics) ? raw.topics.filter((topic): topic is string => typeof topic === 'string') : [],
    fork: bool('fork'),
    archived: bool('archived'),
    size: num('size'),
    default_branch: str('default_branch') || 'main',
    pushed_at: str('pushed_at') || str('updated_at') || '',
    updated_at: str('updated_at') || '',
    created_at: str('created_at') || '',
    images: [],
  };
}

async function fetchRepoImages(repo: GitHubRepo, fresh: boolean): Promise<RepoImage[]> {
  const url = `https://raw.githubusercontent.com/${repo.full_name}/${repo.default_branch}/README.md`;
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': `${GITHUB_USERNAME}-portfolio` },
      ...cacheOptions(fresh),
    });
    if (!response.ok) return [];
    const markdown = await response.text();
    return extractRepoImages(markdown, repo);
  } catch {
    return [];
  }
}

interface RawContributor {
  login?: string;
  avatar_url?: string;
  html_url?: string;
  contributions?: number;
  type?: string;
}

async function fetchContributors(
  username: string,
  repos: GitHubRepo[],
  profile: GitHubProfile | null,
  fresh: boolean,
): Promise<Contributor[]> {
  const result: Contributor[] = [];
  const seen = new Set<string>();

  const add = (contributor: Contributor) => {
    const key = contributor.login.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(contributor);
  };

  if (profile) {
    add({
      login: profile.login,
      avatar_url: profile.avatar_url,
      html_url: profile.html_url,
      contributions: -1,
    });
  }

  // Only inspect a few forked repositories, so the unauthenticated API budget stays small.
  const forkedRepos = repos
    .filter((repo) => !repo.fork && repo.forks_count > 0)
    .sort((a, b) => b.forks_count - a.forks_count || b.stargazers_count - a.stargazers_count)
    .slice(0, 3);

  for (const repo of forkedRepos) {
    const response = await fetchJson<RawContributor[]>(
      `${API_BASE}/repos/${encodeURIComponent(username)}/${encodeURIComponent(repo.name)}/contributors?per_page=8`,
      { fresh, allow404: true },
    );
    if (!Array.isArray(response.data)) continue;
    for (const item of response.data) {
      if (!item || typeof item.login !== 'string' || typeof item.avatar_url !== 'string') continue;
      if (item.type && item.type !== 'User') continue;
      add({
        login: item.login,
        avatar_url: item.avatar_url,
        html_url:
          typeof item.html_url === 'string' ? item.html_url : `https://github.com/${item.login}`,
        contributions: typeof item.contributions === 'number' ? item.contributions : 0,
      });
    }
  }

  return result;
}

async function buildPortfolioData(fresh: boolean): Promise<PortfolioData> {
  const username = GITHUB_USERNAME;
  const fetchedAt = new Date().toISOString();

  const [profileResult, reposResult, readme] = await Promise.all([
    fetchJson<Record<string, unknown>>(`${API_BASE}/users/${encodeURIComponent(username)}`, { fresh }),
    fetchJson<Record<string, unknown>[]>(
      `${API_BASE}/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=100`,
      { fresh },
    ),
    fetchReadme(fresh),
  ]);

  const profile = profileResult.data ? selectProfile(profileResult.data) : null;
  const hiddenNames = new Set(HIDDEN_REPOSITORIES.map((name) => name.toLowerCase()));
  const allRepos = Array.isArray(reposResult.data) ? reposResult.data.map(selectRepo) : [];
  const hiddenCount = allRepos.filter((repo) => hiddenNames.has(repo.name.toLowerCase())).length;
  const rawRepos = allRepos.filter((repo) => !hiddenNames.has(repo.name.toLowerCase()));
  if (profile) {
    profile.public_repos = Math.max(0, profile.public_repos - hiddenCount);
  }
  const reposWithImages = await Promise.all(
    rawRepos.map(async (repo) =>
      repo.fork ? repo : { ...repo, images: await fetchRepoImages(repo, fresh) },
    ),
  );
  const repos = reposWithImages;
  const socials = mergeSocialLinks(readme.socials, profile);
  const contributors = profile
    ? await fetchContributors(username, repos, profile, fresh)
    : [];

  const errors = [profileResult.error, reposResult.error].filter(Boolean);
  if (profileResult.data && reposResult.error) {
    errors.push('Repositories could not be refreshed, so the project list may be incomplete.');
  }

  return {
    username,
    profile,
    repos,
    readme,
    socials,
    contributors,
    fetchedAt,
    error: errors.length > 0 ? errors.join(' ') : undefined,
  };
}

/** Cached read used by the page, metadata, and API routes. */
export async function getPortfolioData(): Promise<PortfolioData> {
  return buildPortfolioData(false);
}

/** Bypasses the GitHub fetch cache. Call only after invalidation or from a refresh route. */
export async function getFreshPortfolioData(): Promise<PortfolioData> {
  return buildPortfolioData(true);
}

export function computeStats(data: Pick<PortfolioData, 'profile' | 'repos'>): PortfolioStats {
  const totalStars = data.repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
  const totalForks = data.repos.reduce((sum, repo) => sum + repo.forks_count, 0);
  return {
    publicRepos: data.profile?.public_repos ?? data.repos.length,
    stars: totalStars,
    forks: totalForks,
    followers: data.profile?.followers ?? 0,
  };
}

export function getReadmeForProfile(readme: ReadmeData, profile: GitHubProfile | null): ReadmeData {
  if (readme.exists) return readme;
  return {
    ...readme,
    role: readme.role ?? null,
    location: readme.location ?? profile?.location ?? null,
  };
}
