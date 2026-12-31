export interface GitHubProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
  bio: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  email: string | null;
  twitter_username: string | null;
  hireable: boolean | null;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

export interface RepoImage {
  url: string;
  alt: string;
  caption: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  watchers_count: number;
  open_issues_count: number;
  topics: string[];
  fork: boolean;
  archived: boolean;
  size: number;
  default_branch: string;
  pushed_at: string;
  updated_at: string;
  created_at: string;
  /** Verified pictures extracted from this repository's own README. */
  images: RepoImage[];
}

export interface Contributor {
  login: string;
  avatar_url: string;
  html_url: string;
  contributions: number;
}

export type SocialKind = 'social' | 'contact' | 'support';

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  kind: SocialKind;
  source: 'readme' | 'profile';
}

export interface ReadmeFact {
  label: string;
  value: string;
}

export interface SkillGroup {
  category: string;
  items: string[];
}

export interface ReadmeData {
  exists: boolean;
  sourceUrl: string | null;
  branch: 'main' | 'master' | null;
  tagline: string | null;
  role: string | null;
  location: string | null;
  facts: ReadmeFact[];
  skills: SkillGroup[];
  socials: SocialLink[];
}

export interface PortfolioStats {
  publicRepos: number;
  stars: number;
  forks: number;
  followers: number;
}

export interface PortfolioData {
  username: string;
  profile: GitHubProfile | null;
  repos: GitHubRepo[];
  readme: ReadmeData;
  socials: SocialLink[];
  contributors: Contributor[];
  fetchedAt: string;
  error?: string;
}

export type RepoSort = 'updated' | 'stars' | 'name';
