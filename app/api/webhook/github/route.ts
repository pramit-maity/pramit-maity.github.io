import { createHmac, timingSafeEqual } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { GITHUB_CACHE_TAG } from '@/lib/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function verifySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !signature.startsWith('sha256=')) return false;
  const expected = `sha256=${createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')}`;
  const providedBuffer = Buffer.from(signature, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  if (providedBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(providedBuffer, expectedBuffer);
}

/**
 * GitHub webhook receiver. Configure a repository or organisation webhook to
 * POST here with content type application/json and a shared secret.
 */
export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      {
        ok: false,
        error: 'GITHUB_WEBHOOK_SECRET is not configured on this deployment.',
        code: 'WEBHOOK_NOT_CONFIGURED',
      },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const signature = request.headers.get('x-hub-signature-256');
  if (!verifySignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { ok: false, error: 'Invalid webhook signature.', code: 'INVALID_SIGNATURE' },
      { status: 401 },
    );
  }

  const event = request.headers.get('x-github-event') ?? 'unknown';

  if (event === 'ping') {
    return NextResponse.json({ ok: true, pong: true, event });
  }

  revalidateTag(GITHUB_CACHE_TAG, { expire: 0 });
  revalidatePath('/', 'page');

  return NextResponse.json({
    ok: true,
    revalidated: true,
    event,
    receivedAt: new Date().toISOString(),
  });
}
