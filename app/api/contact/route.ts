import { NextResponse } from 'next/server';
import { getContactConfig } from '@/lib/contact';
import { getPortfolioData } from '@/lib/github';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ContactPayload {
  name?: unknown;
  email?: unknown;
  message?: unknown;
  website?: unknown;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanLine(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLength) : '';
}

export async function POST(request: Request) {
  let payload: ContactPayload;
  try {
    payload = (await request.json()) as ContactPayload;
  } catch {
    return NextResponse.json(
      { ok: false, code: 'INVALID_BODY', message: 'The request body must be valid JSON.' },
      { status: 400 },
    );
  }

  // Honeypot field: real visitors never fill it.
  if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
    return NextResponse.json({ ok: false, code: 'REJECTED', message: 'Message rejected.' }, { status: 400 });
  }

  const name = cleanLine(payload.name, 80);
  const email = cleanLine(payload.email, 160).toLowerCase();
  const message = typeof payload.message === 'string' ? payload.message.trim().slice(0, 5000) : '';

  const fieldErrors: Record<string, string> = {};
  if (name.length < 2) fieldErrors.name = 'Enter your name (2–80 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fieldErrors.email = 'Enter a valid email address.';
  if (message.length < 10) fieldErrors.message = 'Write a message of at least 10 characters.';

  if (Object.keys(fieldErrors).length > 0) {
    return NextResponse.json(
      {
        ok: false,
        code: 'VALIDATION_ERROR',
        message: 'Check the highlighted fields and try again.',
        fieldErrors,
      },
      { status: 400 },
    );
  }

  let socials: Awaited<ReturnType<typeof getPortfolioData>>['socials'] = [];
  if (process.env.RESEND_API_KEY && !process.env.CONTACT_TO_EMAIL) {
    try {
      const data = await getPortfolioData();
      socials = data.socials;
    } catch {
      // The configuration check below reports the missing address.
    }
  }

  const config = getContactConfig(socials);
  if (!config.configured || !config.provider) {
    return NextResponse.json(
      {
        ok: false,
        code: 'NOT_CONFIGURED',
        message: 'The contact form is not connected on this deployment yet.',
        missing: config.missing,
      },
      { status: 503 },
    );
  }

  const subject = `Portfolio message from ${name}`;
  const textBody = `Name: ${name}\nEmail: ${email}\n\n${message}`;
  const htmlBody = `
    <div style="font-family:Arial,sans-serif;line-height:1.6;color:#1b1630">
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Message:</strong></p>
      <p style="white-space:pre-wrap">${escapeHtml(message)}</p>
    </div>
  `.trim();

  if (config.provider === 'resend') {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    if (!apiKey || !config.toEmail) {
      return NextResponse.json(
        { ok: false, code: 'NOT_CONFIGURED', message: 'Email delivery is not configured.' },
        { status: 503 },
      );
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: config.fromEmail,
          to: [config.toEmail],
          reply_to: email,
          subject,
          text: textBody,
          html: htmlBody,
        }),
        cache: 'no-store',
      });

      if (!response.ok) {
        console.error('Resend delivery failed with status', response.status);
        return NextResponse.json(
          {
            ok: false,
            code: 'DELIVERY_FAILED',
            message: 'The email provider rejected the message. Please try again or use the direct email link.',
          },
          { status: 502 },
        );
      }
    } catch (error) {
      console.error('Resend request failed', error instanceof Error ? error.message : 'unknown error');
      return NextResponse.json(
        {
          ok: false,
          code: 'DELIVERY_FAILED',
          message: 'The email provider could not be reached. Please try again or use the direct email link.',
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ ok: true, provider: 'resend' }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const formspreeId = process.env.FORMSPREE_ID?.trim();
  if (!formspreeId) {
    return NextResponse.json(
      { ok: false, code: 'NOT_CONFIGURED', message: 'Email delivery is not configured.' },
      { status: 503 },
    );
  }

  try {
    const response = await fetch(`https://formspree.io/f/${encodeURIComponent(formspreeId)}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        email,
        message,
        _subject: subject,
      }),
      cache: 'no-store',
    });

    if (!response.ok) {
      console.error('Formspree delivery failed with status', response.status);
      return NextResponse.json(
        {
          ok: false,
          code: 'DELIVERY_FAILED',
          message: 'The form provider rejected the message. Please try again or use the direct email link.',
        },
        { status: 502 },
      );
    }
  } catch (error) {
    console.error('Formspree request failed', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json(
      {
        ok: false,
        code: 'DELIVERY_FAILED',
        message: 'The form provider could not be reached. Please try again or use the direct email link.',
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, provider: 'formspree' }, { headers: { 'Cache-Control': 'no-store' } });
}
