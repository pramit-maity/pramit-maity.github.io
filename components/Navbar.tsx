'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useScroll,
  useSpring,
} from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import type { PortfolioData } from '@/lib/types';
import { initialsFromName } from '@/lib/format';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { BrandIcon } from '@/components/ui/BrandIcon';
import { ThemeToggle } from '@/components/providers/ThemeToggle';
import { SocialIconLinks } from '@/components/SocialLinks';

const NAV_ITEMS = [
  { id: 'about', label: 'About' },
  { id: 'work', label: 'Work' },
  { id: 'carousel', label: 'Carousel' },
  { id: 'helix', label: 'Helix' },
  { id: 'contact', label: 'Contact' },
] as const;

export function Navbar({ data }: { data: PortfolioData }) {
  const profile = data.profile;
  const displayName = profile?.name || profile?.login || data.username;
  const handle = profile?.login || data.username;
  const githubUrl = profile?.html_url || `https://github.com/${handle}`;
  const initials = initialsFromName(profile?.name || handle);

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('');
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const linksRef = useRef<HTMLElement | null>(null);
  const navLockRef = useRef<{ id: string; until: number } | null>(null);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    animate: boolean;
  } | null>(null);
  const reduced = usePrefersReducedMotion();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 150, damping: 30, mass: 0.35 });
  const progress = reduced ? scrollYProgress : smoothProgress;

  const readmeSocials = data.socials.filter((link) => link.source === 'readme');
  const quickSocials = (readmeSocials.length > 0 ? readmeSocials : data.socials)
    .filter((link) => link.id !== 'github' && link.kind !== 'support')
    .slice(0, 2);
  const drawerSocials = data.socials.filter((link) => link.kind !== 'support');

  useEffect(() => {
    const ids = NAV_ITEMS.map((item) => item.id as string);

    const update = () => {
      // A tab click sets its target at once. Hold that tab while the smooth
      // scroll runs so the indicator slides to the clicked tab without flicker.
      const lock = navLockRef.current;
      if (lock && performance.now() < lock.until) {
        setActiveSection((previous) => (previous === lock.id ? previous : lock.id));
        return;
      }
      navLockRef.current = null;

      // Query sections fresh on every update; hydrated layouts can replace
      // nodes, and a detached node reports a zero rectangle.
      const line = Math.max(110, Math.min(window.innerHeight * 0.36, 340));
      let current = '';

      for (const id of ids) {
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.getBoundingClientRect().top <= line) {
          current = id;
        }
      }

      // Short final sections can never reach the line; pick them at page end.
      const doc = document.documentElement;
      if (window.scrollY + window.innerHeight >= doc.scrollHeight - 8) {
        current = ids[ids.length - 1];
      }

      if (window.scrollY < 4) current = '';
      setActiveSection((previous) => (previous === current ? previous : current));
    };

    // Update directly (no requestAnimationFrame gate): a background tab pauses
    // animation frames, and the highlight must still follow scroll position.
    const requestUpdate = () => update();

    update();
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate);
    window.addEventListener('orientationchange', requestUpdate);
    window.addEventListener('hashchange', requestUpdate);
    window.addEventListener('pageshow', requestUpdate);
    const resizeObserver = new ResizeObserver(requestUpdate);
    resizeObserver.observe(document.body);

    return () => {
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('pageshow', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
      window.removeEventListener('orientationchange', requestUpdate);
      window.removeEventListener('hashchange', requestUpdate);
      resizeObserver.disconnect();
    };
  }, []);

  // Keep the sliding indicator under the active tab, including after resize,
  // orientation change and web-font loading.
  useEffect(() => {
    const nav = linksRef.current;
    if (!nav) return;

    const measure = () => {
      const active = nav.querySelector<HTMLElement>('.navbar__link.is-active');
      if (!active || active.offsetParent === null) {
        setIndicator(null);
        return;
      }
      const navBox = nav.getBoundingClientRect();
      const box = active.getBoundingClientRect();
      if (box.width < 1) {
        setIndicator(null);
        return;
      }
      const left = box.left - navBox.left - nav.clientLeft;
      const width = box.width;
      setIndicator((previous) => {
        if (
          previous &&
          Math.abs(previous.left - left) < 0.25 &&
          Math.abs(previous.width - width) < 0.25
        ) {
          return previous;
        }
        return { left, width, animate: Boolean(previous) };
      });
    };

    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(nav);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    document.fonts?.ready.then(measure).catch(() => undefined);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [activeSection]);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
  }, []);

  const handleNavClick = useCallback((id: string) => {
    navLockRef.current = { id, until: performance.now() + 1200 };
    setActiveSection(id);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = sheetRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
      );
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !sheetRef.current?.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => {
      sheetRef.current?.querySelector<HTMLElement>('a[href], button')?.focus();
    }, 90);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [menuOpen]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) setMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return (
    <LayoutGroup id="site-nav">
      <header className="navbar-wrap">
        <div className="navbar glass">
          <a href="#top" className="navbar__brand" aria-label={`${displayName} — back to top`}>
            <span className="navbar__monogram" aria-hidden="true">
              {initials}
            </span>
            <span className="navbar__brand-text">
              <span className="navbar__name">{displayName}</span>
              <span className="navbar__handle">@{handle}</span>
            </span>
          </a>

          <nav ref={linksRef} className="navbar__links glass-soft" aria-label="Primary navigation">
            <span
              className={`navbar__indicator ${indicator ? 'is-visible' : ''}`}
              style={{
                width: indicator?.width ?? 0,
                transform: `translate3d(${indicator?.left ?? 0}px, 0, 0)`,
                transition:
                  indicator && !indicator.animate ? 'opacity 0.24s ease' : undefined,
              }}
              aria-hidden="true"
            />
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`navbar__link ${activeSection === item.id ? 'is-active' : ''}`}
                aria-current={activeSection === item.id ? 'location' : undefined}
                onClick={() => handleNavClick(item.id)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="navbar__actions">
            <SocialIconLinks links={quickSocials} compact className="nav-socials" />
            <ThemeToggle />
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="icon-btn glass nav-github"
              aria-label={`${displayName} on GitHub (opens in a new tab)`}
              title="GitHub profile"
            >
              <BrandIcon id="github" className="h-[18px] w-[18px]" />
            </a>
            <button
              ref={menuButtonRef}
              type="button"
              className="icon-btn glass nav-menu-btn"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen((value) => !value)}
            >
              {!menuOpen ? (
                <motion.span
                  layoutId="nav-sheet-surface"
                  className="nav-menu-btn__surface"
                  transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                />
              ) : null}
              <span className="icon-swap nav-menu-btn__icon" aria-hidden="true">
                <Menu size={19} className={menuOpen ? 'is-hidden' : 'is-shown'} />
                <X size={19} className={menuOpen ? 'is-shown' : 'is-hidden'} />
              </span>
            </button>
          </div>

          <div className="navbar__track" aria-hidden="true">
            <motion.span className="navbar__progress-bar" style={{ scaleX: progress }} />
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen ? (
          <>
            <motion.div
              key="nav-backdrop"
              className="nav-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={closeMenu}
              aria-hidden="true"
            />
            <motion.div
              key="nav-sheet"
              id="mobile-navigation"
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-label="Site navigation"
              className="mobile-sheet glass"
              layoutId="nav-sheet-surface"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.16 } }}
              transition={{
                layout: { type: 'spring', stiffness: 380, damping: 34 },
                opacity: { duration: 0.2 },
              }}
            >
              <div className="mobile-sheet__handle" aria-hidden="true" />
              <div className="mobile-sheet__head">
                <div>
                  <p className="mobile-sheet__eyebrow">Navigate</p>
                  <p className="mobile-sheet__title">{displayName}</p>
                </div>
                <button
                  type="button"
                  className="icon-btn glass"
                  onClick={() => {
                    closeMenu();
                    menuButtonRef.current?.focus();
                  }}
                  aria-label="Close navigation menu"
                >
                  <X size={19} aria-hidden="true" />
                </button>
              </div>

              <nav className="mobile-sheet__links" aria-label="Mobile navigation">
                {NAV_ITEMS.map((item, index) => (
                  <motion.a
                    key={item.id}
                    href={`#${item.id}`}
                    className={`mobile-sheet__link glass-soft ${
                      activeSection === item.id ? 'is-active' : ''
                    }`}
                    onClick={() => {
                      handleNavClick(item.id);
                      closeMenu();
                    }}
                    initial={reduced ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + index * 0.035, duration: 0.24, ease: 'easeOut' }}
                  >
                    <span className="mobile-sheet__index">0{index + 1}</span>
                    <span>{item.label}</span>
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </motion.a>
                ))}
              </nav>

              {drawerSocials.length > 0 ? (
                <div className="mobile-sheet__socials">
                  <p className="mobile-sheet__eyebrow">Verified links from GitHub</p>
                  <div className="mobile-sheet__social-grid">
                    {drawerSocials.map((link) => (
                      <a
                        key={`${link.id}-${link.url}`}
                        href={link.url}
                        className="mobile-sheet__social glass-soft"
                        {...(link.url.startsWith('mailto:')
                          ? {}
                          : { target: '_blank', rel: 'noopener noreferrer' })}
                      >
                        <BrandIcon id={link.id} className="h-[17px] w-[17px]" />
                        <span>{link.label}</span>
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </LayoutGroup>
  );
}
