'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CircleAlert,
  Info,
  LoaderCircle,
  Send,
} from 'lucide-react';
import type { SocialLink } from '@/lib/types';
import { DecodeText } from '@/components/ui/DecodeText';
import { Magnetic } from '@/components/ui/Magnetic';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { VerifiedLinkRow } from '@/components/SocialLinks';

export interface PublicContactConfig {
  configured: boolean;
  provider: 'resend' | 'formspree' | null;
  missing: string[];
}

interface ContactSectionProps {
  socials: SocialLink[];
  username: string;
  contactConfig: PublicContactConfig;
  isDev: boolean;
}

type Status = 'idle' | 'submitting' | 'success' | 'error';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactSection({ socials, username, contactConfig, isDev }: ContactSectionProps) {
  const socialLinks = useMemo(() => socials.filter((link) => link.kind !== 'support'), [socials]);
  const supportLinks = useMemo(() => socials.filter((link) => link.kind === 'support'), [socials]);
  const contactEmail =
    socials.find((link) => link.url.startsWith('mailto:'))?.url.slice(7) || null;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sentName, setSentName] = useState('');

  const submitting = status === 'submitting';
  const providerLabel =
    contactConfig.provider === 'resend'
      ? 'Resend'
      : contactConfig.provider === 'formspree'
        ? 'Formspree'
        : null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);

    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = 'Enter your name (2–80 characters).';
    if (!EMAIL_PATTERN.test(email.trim())) nextErrors.email = 'Enter a valid email address.';
    if (message.trim().length < 10) nextErrors.message = 'Write a message of at least 10 characters.';

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setStatus('error');
      setErrorMessage('Check the highlighted fields and try again.');
      return;
    }

    const markSuccess = () => {
      setSentName(name.trim());
      setStatus('success');
      setName('');
      setEmail('');
      setMessage('');
      setWebsite('');
      setFieldErrors({});
      setErrorMessage(null);
    };

    setStatus('submitting');
    try {
      // GitHub Pages has no contact API route. There the form posts straight to
      // Formspree with the public form ID from the build environment.
      if (process.env.NEXT_PUBLIC_STATIC_EXPORT === '1') {
        const formspreeId = (process.env.NEXT_PUBLIC_FORMSPREE_ID || '').trim();
        if (!formspreeId) {
          setStatus('error');
          setErrorMessage('The contact form is not connected on this deployment yet.');
          return;
        }
        const staticResponse = await fetch(
          `https://formspree.io/f/${encodeURIComponent(formspreeId)}`,
          {
            method: 'POST',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: name.trim(),
              email: email.trim(),
              message: message.trim(),
              _subject: `Portfolio message from ${name.trim()}`,
              // Formspree's honeypot: people never see this field, so a filled
              // value marks the message as a bot and Formspree drops it.
              _gotcha: website.trim(),
            }),
          },
        );
        if (!staticResponse.ok) {
          setStatus('error');
          setErrorMessage(
            'The form provider rejected the message. Please try again or use the direct email link.',
          );
          return;
        }
        markSuccess();
        return;
      }

      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          website,
        }),
      });

      let payload: {
        ok?: boolean;
        message?: string;
        code?: string;
        fieldErrors?: Record<string, string>;
      } = {};
      try {
        payload = (await response.json()) as typeof payload;
      } catch {
        payload = {};
      }

      if (!response.ok || !payload.ok) {
        setStatus('error');
        setFieldErrors(payload.fieldErrors ?? {});
        setErrorMessage(
          payload.message ||
            'The message could not be sent. Please try again or use a verified email link.',
        );
        return;
      }

      markSuccess();
    } catch {
      setStatus('error');
      setErrorMessage(
        'Could not reach the contact endpoint. Check your connection and try again.',
      );
    }
  };

  return (
    <section id="contact" className="section contact" aria-labelledby="contact-title">
      <div className="container">
        <div className="contact__grid">
          <ScrollReveal variant="wipe-up" className="contact-info glass panel-lg">
            <span className="kicker glass-chip">05 · Contact</span>
            <h2 id="contact-title" className="section-title contact-info__title">
              <DecodeText text="Send a message" trigger="view" duration={680} />
            </h2>
            <p className="contact-info__lead">
              Use the form for a direct message, or reach out through a link verified in the live
              GitHub profile and README.
            </p>

            {socialLinks.length > 0 ? (
              <div className="contact-info__group">
                <p className="eyebrow">Verified links</p>
                <div className="verified-links">
                  {socialLinks.map((link) => (
                    <VerifiedLinkRow key={`${link.id}-${link.url}`} link={link} />
                  ))}
                </div>
              </div>
            ) : (
              <p className="honest-empty glass-soft">
                No verified contact links were found in the GitHub profile or README yet.
              </p>
            )}

            {supportLinks.length > 0 ? (
              <div className="contact-info__group">
                <p className="eyebrow">Support my work · from README</p>
                <div className="verified-links verified-links--support">
                  {supportLinks.map((link) => (
                    <VerifiedLinkRow key={`${link.id}-${link.url}`} link={link} />
                  ))}
                </div>
              </div>
            ) : null}

            {contactEmail ? (
              <p className="contact-info__direct glass-soft">
                <BrandIcon id="email" className="h-[17px] w-[17px]" />
                <span>
                  Prefer email?{' '}
                  <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
                </span>
              </p>
            ) : null}

            <p className="contact-info__source">
              Links come from the live GitHub profile and the README of @{username}.
            </p>
          </ScrollReveal>

          <ScrollReveal
            variant="wipe-up"
            delay={0.08}
            className="contact-form-panel glass panel-lg"
          >
            <AnimatePresence mode="wait" initial={false}>
              {status === 'success' ? (
                <motion.div
                  key="contact-success"
                  className="contact-success"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  role="status"
                  aria-live="polite"
                >
                  <span className="contact-success__icon glass-soft" aria-hidden="true">
                    <CheckmarkDraw ring size={68} strokeWidth={2.4} />
                  </span>
                  <h3>Message sent</h3>
                  <p>
                    Thanks{sentName ? `, ${sentName}` : ''}. The mail provider accepted your
                    message, so it is on its way.
                  </p>
                  <button
                    type="button"
                    className="btn btn--glass specular"
                    onClick={() => setStatus('idle')}
                  >
                    Send another message
                  </button>
                </motion.div>
              ) : (
                <motion.form
                  key="contact-form"
                  className="contact-form"
                  onSubmit={handleSubmit}
                  noValidate
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="contact-form__head">
                    <p className="eyebrow">Direct message</p>
                    {contactConfig.configured && providerLabel ? (
                      <p className="config-ready">
                        <span className="status-dot status-dot--mint" aria-hidden="true" />
                        Connected via {providerLabel}
                      </p>
                    ) : null}
                  </div>

                  {!contactConfig.configured ? (
                    <div
                      className={`config-notice glass-soft ${
                        isDev ? 'config-notice--dev' : 'config-notice--prod'
                      }`}
                      role="note"
                    >
                      <Info size={18} aria-hidden="true" className="config-notice__icon" />
                      <div>
                        {isDev ? (
                          <>
                            <p className="config-notice__title">Contact form needs configuration</p>
                            <p>
                              Add <code>RESEND_API_KEY</code> and <code>CONTACT_TO_EMAIL</code>, or{' '}
                              <code>FORMSPREE_ID</code>, to <code>.env.local</code>. Then restart the
                              dev server.
                            </p>
                            {contactConfig.missing.length > 0 ? (
                              <p className="config-notice__missing">
                                Missing: {contactConfig.missing.join(' · ')}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <>
                            <p className="config-notice__title">Contact form is not connected yet</p>
                            <p>
                              This deployment has no email provider configured. A submission will
                              return an error instead of a false success
                              {contactEmail ? ', so use the direct email link if you need to reach out.' : '.'}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  ) : null}

                  <div className={`form-field ${fieldErrors.name ? 'has-error' : ''}`}>
                    <label htmlFor="contact-name">Name</label>
                    <div className="form-input glass-soft">
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        placeholder="Your name"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        maxLength={80}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={fieldErrors.name ? 'contact-name-error' : undefined}
                        disabled={submitting}
                      />
                    </div>
                    {fieldErrors.name ? (
                      <p id="contact-name-error" className="form-error">
                        {fieldErrors.name}
                      </p>
                    ) : null}
                  </div>

                  <div className={`form-field ${fieldErrors.email ? 'has-error' : ''}`}>
                    <label htmlFor="contact-email">Email</label>
                    <div className="form-input glass-soft">
                      <input
                        id="contact-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        placeholder="you@example.com"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        maxLength={160}
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={fieldErrors.email ? 'contact-email-error' : undefined}
                        disabled={submitting}
                      />
                    </div>
                    {fieldErrors.email ? (
                      <p id="contact-email-error" className="form-error">
                        {fieldErrors.email}
                      </p>
                    ) : null}
                  </div>

                  <div className={`form-field ${fieldErrors.message ? 'has-error' : ''}`}>
                    <div className="form-field__label-row">
                      <label htmlFor="contact-message">Message</label>
                      <span className="form-field__count" aria-hidden="true">
                        {message.length} / 5000
                      </span>
                    </div>
                    <div className="form-input form-input--textarea glass-soft">
                      <textarea
                        id="contact-message"
                        name="message"
                        rows={5}
                        placeholder="Tell me what you would like to build or discuss."
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        maxLength={5000}
                        aria-invalid={Boolean(fieldErrors.message)}
                        aria-describedby={fieldErrors.message ? 'contact-message-error' : undefined}
                        disabled={submitting}
                      />
                    </div>
                    {fieldErrors.message ? (
                      <p id="contact-message-error" className="form-error">
                        {fieldErrors.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="contact-honeypot" aria-hidden="true">
                    <label htmlFor="contact-website">Leave this field empty</label>
                    <input
                      id="contact-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                    />
                  </div>

                  {errorMessage ? (
                    <div className="form-alert glass-soft" role="alert">
                      <CircleAlert size={17} aria-hidden="true" />
                      <span>{errorMessage}</span>
                    </div>
                  ) : null}

                  <div className="contact-form__submit-row">
                    <Magnetic
                      type="submit"
                      variant="primary"
                      className="btn--lg contact-form__submit"
                      disabled={submitting}
                    >
                      {submitting ? (
                        <LoaderCircle size={18} className="spin" aria-hidden="true" />
                      ) : (
                        <Send size={17} aria-hidden="true" />
                      )}
                      {submitting ? 'Sending…' : 'Send message'}
                    </Magnetic>
                    <p className="contact-form__fineprint">
                      Nothing is reported as sent unless the mail provider accepts the message.
                    </p>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}
