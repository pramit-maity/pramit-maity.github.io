import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { GITHUB_CACHE_TAG } from '@/lib/config';
import { getFreshPortfolioData } from '@/lib/github';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let lastRefreshAt = 0;
const COOLDOWN_MS = 5000;

/** Manual refresh: bypasses the GitHub cache, then invalidates cached page data. */
export async function POST() {
  const now = Date.now();
  if (now - lastRefreshAt < COOLDOWN_MS) {
    const retryAfter = Math.ceil((COOLDOWN_MS - (now - lastRefreshAt)) / 1000);
    return NextResponse.json(
      {
        ok: false,
        error: `Refresh is cooling down. Try again in ${retryAfter} second${retryAfter === 1 ? '' : 's'}.`,
      },
      { status: 429, headers: { 'Retry-After': String(Math.max(1, retryAfter)) } },
    );
  }
  lastRefreshAt = now;

  const data = await getFreshPortfolioData();

  if (data.error && !data.profile) {
    return NextResponse.json(
      { ok: false, error: data.error, code: 'GITHUB_UNAVAILABLE' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  revalidateTag(GITHUB_CACHE_TAG, { expire: 0 });
  revalidatePath('/', 'page');

  return NextResponse.json(
    { ok: true, data },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
