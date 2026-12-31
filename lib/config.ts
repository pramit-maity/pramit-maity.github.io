export const GITHUB_USERNAME = (process.env.GITHUB_USERNAME || 'pramit-maity').trim();

function clampRevalidate(raw: string | undefined): number {
  const parsed = Number.parseInt(raw || '', 10);
  if (!Number.isFinite(parsed)) return 21600;
  return Math.min(21600, Math.max(3600, parsed));
}

/** Cache lifetime for GitHub data, limited to 1–6 hours. */
export const GITHUB_REVALIDATE_SECONDS = clampRevalidate(process.env.GITHUB_REVALIDATE_SECONDS);

export const GITHUB_CACHE_TAG = 'github-portfolio';
