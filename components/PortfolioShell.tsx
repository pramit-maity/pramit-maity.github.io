'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import type { PortfolioData, PortfolioStats } from '@/lib/types';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { StatsStrip } from '@/components/StatsStrip';
import { AboutSection } from '@/components/AboutSection';
import { RepoGrid } from '@/components/RepoGrid';
import { CarouselSection } from '@/components/CarouselSection';
import { SpiralSection } from '@/components/SpiralSection';
import { ContactSection, type PublicContactConfig } from '@/components/ContactSection';
import { Footer } from '@/components/Footer';
import { RepoPreviewProvider } from '@/components/providers/RepoPreviewProvider';

interface PortfolioShellProps {
  initialData: PortfolioData;
  contactConfig: PublicContactConfig;
  isDev: boolean;
}

export function PortfolioShell({ initialData, contactConfig, isDev }: PortfolioShellProps) {
  const [data, setData] = useState<PortfolioData>(initialData);
  const [refreshing, setRefreshing] = useState(false);
  const refreshLock = useRef(false);

  const stats = useMemo<PortfolioStats>(
    () => ({
      publicRepos: data.profile?.public_repos ?? data.repos.length,
      stars: data.repos.reduce((sum, repo) => sum + repo.stargazers_count, 0),
      forks: data.repos.reduce((sum, repo) => sum + repo.forks_count, 0),
      followers: data.profile?.followers ?? 0,
    }),
    [data],
  );

  // GitHub Pages has no server, so the Sync button reloads the newest
  // published build instead of calling the refresh API route.
  const staticPages = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';

  const onRefresh = useCallback(async () => {
    if (refreshLock.current) return;
    if (staticPages) {
      toast.info('Reloading the newest published build', {
        description:
          'Live refresh needs the Node.js server. This GitHub Pages site rebuilds from GitHub every 6 hours and on each push.',
      });
      window.setTimeout(() => window.location.reload(), 1200);
      return;
    }
    refreshLock.current = true;
    setRefreshing(true);

    try {
      const response = await fetch('/api/github/refresh', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      let payload: { ok?: boolean; data?: PortfolioData; error?: string } = {};
      try {
        payload = (await response.json()) as typeof payload;
      } catch {
        payload = {};
      }

      if (!response.ok || !payload.ok || !payload.data) {
        toast.error('GitHub sync failed', {
          description:
            payload.error || 'The live GitHub data could not be refreshed. Showing the last good data.',
          duration: 4500,
        });
        return;
      }

      setData(payload.data);
      toast.success('GitHub data refreshed', {
        description: `Synced ${payload.data.repos.length} public repositories from @${payload.data.username}.`,
      });
    } catch {
      toast.error('GitHub sync failed', {
        description: 'Could not reach the refresh endpoint. Check your connection and try again.',
        duration: 4500,
      });
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  }, [staticPages]);

  return (
    <RepoPreviewProvider>
      <Navbar data={data} />
      <main id="main" className="site-main">
        <Hero data={data} stats={stats} onRefresh={onRefresh} refreshing={refreshing} />
        {data.profile ? <StatsStrip stats={stats} fetchedAt={data.fetchedAt} /> : null}
        <AboutSection data={data} />
        <RepoGrid
          repos={data.repos}
          username={data.username}
          fetchedAt={data.fetchedAt}
          refreshing={refreshing}
          onRefresh={onRefresh}
          error={data.error}
        />
        <CarouselSection repos={data.repos} />
        <SpiralSection repos={data.repos} />
        <ContactSection
          socials={data.socials}
          username={data.username}
          contactConfig={contactConfig}
          isDev={isDev}
        />
      </main>
      <Footer data={data} />

      <Toaster
        position="bottom-right"
        expand={false}
        visibleToasts={3}
        gap={10}
        closeButton
        toastOptions={{
          unstyled: true,
          classNames: {
            toast: 'glass-toast',
            title: 'glass-toast__title',
            description: 'glass-toast__desc',
            actionButton: 'glass-toast__action',
            cancelButton: 'glass-toast__cancel',
            closeButton: 'glass-toast__close',
            icon: 'glass-toast__icon',
          },
        }}
      />
    </RepoPreviewProvider>
  );
}
