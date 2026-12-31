import { contactEmailFromLinks } from './readme';
import type { SocialLink } from './types';

export type ContactProvider = 'resend' | 'formspree' | null;

export interface ContactConfigStatus {
  configured: boolean;
  provider: ContactProvider;
  toEmail: string | null;
  fromEmail: string | null;
  missing: string[];
}

export function getContactConfig(socials: SocialLink[] = []): ContactConfigStatus {
  // Static GitHub Pages builds have no server route. Only the public Formspree
  // form ID can deliver messages there, sent from the browser.
  const staticPages = process.env.NEXT_PUBLIC_STATIC_EXPORT === '1';
  const resendKey = staticPages ? undefined : process.env.RESEND_API_KEY?.trim();
  const formspreeId = (
    process.env.FORMSPREE_ID ||
    (staticPages ? process.env.NEXT_PUBLIC_FORMSPREE_ID : '') ||
    ''
  ).trim();
  const toEmail = (process.env.CONTACT_TO_EMAIL?.trim() || contactEmailFromLinks(socials) || '').trim();
  const fromEmail = (process.env.CONTACT_FROM_EMAIL?.trim() || 'Portfolio Contact <onboarding@resend.dev>').trim();

  const resendReady = Boolean(resendKey && toEmail);
  if (resendReady) {
    return {
      configured: true,
      provider: 'resend',
      toEmail,
      fromEmail,
      missing: [],
    };
  }

  if (formspreeId) {
    return {
      configured: true,
      provider: 'formspree',
      toEmail: null,
      fromEmail: null,
      missing: [],
    };
  }

  const missing: string[] = [];
  if (!resendKey && !formspreeId) {
    missing.push(staticPages ? 'NEXT_PUBLIC_FORMSPREE_ID' : 'RESEND_API_KEY (or FORMSPREE_ID)');
  } else if (resendKey && !toEmail) {
    missing.push('CONTACT_TO_EMAIL (or FORMSPREE_ID)');
  }

  return {
    configured: false,
    provider: null,
    toEmail: toEmail || null,
    fromEmail: null,
    missing,
  };
}
