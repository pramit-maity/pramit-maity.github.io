import type { NextConfig } from 'next';

// GitHub Pages serves static files only. The Pages build sets GITHUB_PAGES=true.
// Normal builds keep the server features: API routes, ISR and manual refresh.
const isGitHubPages = process.env.GITHUB_PAGES === 'true';
const basePath = isGitHubPages ? (process.env.NEXT_PUBLIC_BASE_PATH || '').trim() : '';

const nextConfig: NextConfig = {
  output: isGitHubPages ? 'export' : undefined,
  basePath: basePath || undefined,
  trailingSlash: isGitHubPages ? true : undefined,
  images: {
    unoptimized: isGitHubPages,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        pathname: '/**',
      },
    ],
  },
  poweredByHeader: false,
};

export default nextConfig;
