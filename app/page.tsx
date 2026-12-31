import type { Metadata } from 'next';
import { getContactConfig } from '@/lib/contact';
import { getPortfolioData } from '@/lib/github';
import { PortfolioShell } from '@/components/PortfolioShell';

export const revalidate = 21600;

export async function generateMetadata(): Promise<Metadata> {
  const data = await getPortfolioData();
  const profile = data.profile;
  const displayName = profile?.name || `@${data.username}`;
  const title = profile
    ? `${displayName} — Engineering Portfolio`
    : `${displayName} — Live GitHub Portfolio`;
  const description =
    profile?.bio ||
    data.readme.tagline ||
    (data.readme.role
      ? `${displayName}: ${data.readme.role}. Live public repositories and verified links from GitHub.`
      : `Live public repositories, GitHub statistics and verified links from @${data.username}.`);

  return {
    title: { absolute: title },
    description,
    openGraph: {
      title,
      description,
      type: 'profile',
      username: data.username,
      images: profile?.avatar_url
        ? [{ url: profile.avatar_url, alt: `${displayName} GitHub avatar` }]
        : undefined,
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: profile?.avatar_url ? [profile.avatar_url] : undefined,
    },
  };
}

export default async function HomePage() {
  const data = await getPortfolioData();
  const contact = getContactConfig(data.socials);

  return (
    <PortfolioShell
      initialData={data}
      contactConfig={{
        configured: contact.configured,
        provider: contact.provider,
        missing: contact.missing,
      }}
      isDev={process.env.NODE_ENV === 'development'}
    />
  );
}
