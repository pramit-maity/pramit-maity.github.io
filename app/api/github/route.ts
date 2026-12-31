import { NextResponse } from 'next/server';
import { getPortfolioData } from '@/lib/github';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Returns the cached GitHub portfolio payload. */
export async function GET() {
  const data = await getPortfolioData();
  return NextResponse.json(
    { ok: true, data },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
