'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  CircleAlert,
  EyeOff,
  Hash,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { GitHubRepo, RepoSort } from '@/lib/types';
import { formatDateTimeUtc } from '@/lib/format';
import { languageColor } from '@/lib/language-colors';
import { usePrefersReducedMotion } from '@/hooks/useMedia';
import { DecodeText } from '@/components/ui/DecodeText';
import { Magnetic } from '@/components/ui/Magnetic';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import { RepoCard } from '@/components/RepoCard';

interface RepoGridProps {
  repos: GitHubRepo[];
  username: string;
  fetchedAt: string;
  refreshing: boolean;
  onRefresh: () => void;
  error?: string;
}

interface Chip {
  key: string;
  type: 'language' | 'topic';
  label: string;
  value: string;
  count: number;
  color?: string | null;
}

const MAX_VISIBLE_CHIPS = 5;

function repoTime(repo: GitHubRepo): number {
  return new Date(repo.pushed_at || repo.updated_at).getTime() || 0;
}

function sortRepoList(list: GitHubRepo[], sort: RepoSort): GitHubRepo[] {
  const copy = [...list];
  if (sort === 'stars') {
    copy.sort(
      (a, b) =>
        b.stargazers_count - a.stargazers_count ||
        repoTime(b) - repoTime(a) ||
        a.name.localeCompare(b.name),
    );
  } else if (sort === 'name') {
    copy.sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  } else {
    copy.sort(
      (a, b) =>
        repoTime(b) - repoTime(a) ||
        b.stargazers_count - a.stargazers_count ||
        a.name.localeCompare(b.name),
    );
  }
  return copy;
}

export function RepoGrid({ repos, username, fetchedAt, refreshing, onRefresh, error }: RepoGridProps) {
  const reduced = usePrefersReducedMotion();
  const storageKey = `portfolio:hidden-repos:${username}`;

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<RepoSort>('updated');
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [showForks, setShowForks] = useState(false);
  const [chipsExpanded, setChipsExpanded] = useState(false);
  const [hidden, setHidden] = useState<string[]>([]);
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setHidden(parsed.filter((item): item is string => typeof item === 'string'));
        }
      }
    } catch {
      // Ignore unavailable or corrupt local storage.
    }
    setStorageReady(true);
  }, [storageKey]);

  useEffect(() => {
    if (!storageReady) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(hidden));
    } catch {
      // Storage can be full or blocked; hiding still works for this session.
    }
  }, [hidden, storageKey, storageReady]);

  const forkCount = useMemo(() => repos.filter((repo) => repo.fork).length, [repos]);
  const baseRepos = useMemo(
    () => repos.filter((repo) => showForks || !repo.fork),
    [repos, showForks],
  );

  const chips = useMemo<Chip[]>(() => {
    const languages = new Map<string, { count: number; color: string }>();
    const topics = new Map<string, number>();

    for (const repo of baseRepos) {
      if (repo.language) {
        const current = languages.get(repo.language);
        languages.set(repo.language, {
          count: (current?.count ?? 0) + 1,
          color: languageColor(repo.language),
        });
      }
      for (const topic of repo.topics) {
        const clean = topic.trim();
        if (!clean) continue;
        topics.set(clean, (topics.get(clean) ?? 0) + 1);
      }
    }

    const languageChips: Chip[] = Array.from(languages.entries())
      .sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))
      .map(([label, info]) => ({
        key: `language:${label}`,
        type: 'language' as const,
        label,
        value: label,
        count: info.count,
        color: info.color,
      }));

    const topicChips: Chip[] = Array.from(topics.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([label, count]) => ({
        key: `topic:${label.toLowerCase()}`,
        type: 'topic' as const,
        label,
        value: label,
        count,
      }));

    return [...languageChips, ...topicChips];
  }, [baseRepos]);

  const effectiveFilter = useMemo(
    () => chips.find((chip) => chip.key === activeFilter) ?? null,
    [activeFilter, chips],
  );

  const visibleChips = useMemo(() => {
    if (chipsExpanded || chips.length <= MAX_VISIBLE_CHIPS) return chips;
    const visible = chips.slice(0, MAX_VISIBLE_CHIPS);
    if (effectiveFilter && !visible.some((chip) => chip.key === effectiveFilter.key)) {
      visible[visible.length - 1] = effectiveFilter;
    }
    return visible;
  }, [chips, chipsExpanded, effectiveFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = baseRepos.filter((repo) => !hidden.includes(repo.name));

    if (effectiveFilter) {
      if (effectiveFilter.type === 'language') {
        list = list.filter((repo) => repo.language === effectiveFilter.value);
      } else {
        const target = effectiveFilter.value.toLowerCase();
        list = list.filter((repo) => repo.topics.some((topic) => topic.toLowerCase() === target));
      }
    }

    if (q) {
      list = list.filter((repo) => {
        const haystack = [
          repo.name,
          repo.full_name,
          repo.description ?? '',
          repo.language ?? '',
          repo.topics.join(' '),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    return sortRepoList(list, sort);
  }, [baseRepos, effectiveFilter, hidden, query, sort]);

  const hasActiveFilters = Boolean(query.trim() || effectiveFilter || showForks);

  const clearFilters = useCallback(() => {
    setQuery('');
    setActiveFilter(null);
    setShowForks(false);
    setSort('updated');
  }, []);

  const restoreHidden = useCallback(() => {
    setHidden([]);
  }, []);

  const hideRepo = useCallback((repo: GitHubRepo) => {
    setHidden((previous) => (previous.includes(repo.name) ? previous : [...previous, repo.name]));
    toast('Repository hidden locally', {
      description: `${repo.name} is hidden on this device only.`,
      duration: 4200,
      action: {
        label: 'Undo',
        onClick: () => {
          setHidden((previous) => previous.filter((name) => name !== repo.name));
        },
      },
    });
  }, []);

  const emptyTitle =
    repos.length === 0 ? 'No public repositories returned' : 'No repositories match these filters';

  return (
    <section id="work" className="section work" aria-labelledby="work-title">
      <div className="container">
        <ScrollReveal variant="wipe-up" className="section-heading">
          <div>
            <span className="kicker glass-chip">02 · Repositories</span>
            <h2 id="work-title" className="section-title">
              <DecodeText text="Repositories" trigger="view" duration={680} />
            </h2>
          </div>
          <div className="work__heading-side">
            <p className="section-note">
              Every public repository from @{username}, synced from the GitHub API. Last synced{' '}
              {formatDateTimeUtc(fetchedAt)}.
            </p>
            {process.env.NEXT_PUBLIC_STATIC_EXPORT === '1' ? (
              <p className="work__rebuild-note">
                This site is a fixed build. A new repository shows after the next automatic
                rebuild, within 6 hours.
              </p>
            ) : null}
            <Magnetic
              variant="glass"
              onClick={onRefresh}
              disabled={refreshing}
              className="work__sync-btn"
            >
              <RefreshCw size={16} className={refreshing ? 'spin' : ''} aria-hidden="true" />
              {refreshing ? 'Syncing…' : 'Sync GitHub'}
            </Magnetic>
          </div>
        </ScrollReveal>

        {error ? (
          <div className="work__warning glass-soft" role="status">
            <CircleAlert size={17} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : null}

        <ScrollReveal variant="wipe-up" delay={0.05} className="repo-toolbar glass panel-md">
          <div className="repo-toolbar__top">
            <label className="search-field glass-soft">
              <Search size={18} aria-hidden="true" className="search-field__icon" />
              <span className="sr-only">Search repositories</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name, description, language or topic…"
                autoComplete="off"
                spellCheck={false}
                className="search-field__input"
              />
              {query ? (
                <button
                  type="button"
                  className="search-field__clear"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              ) : null}
            </label>

            <div className="repo-toolbar__controls">
              <label className="sort-field glass-soft">
                <span className="sr-only">Sort repositories</span>
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value as RepoSort)}
                  className="sort-field__select"
                >
                  <option value="updated">Recently updated</option>
                  <option value="stars">Most stars</option>
                  <option value="name">Name (A–Z)</option>
                </select>
                <ChevronDown size={16} aria-hidden="true" className="sort-field__icon" />
              </label>

              <label className="fork-toggle glass-soft">
                <input
                  type="checkbox"
                  checked={showForks}
                  onChange={(event) => setShowForks(event.target.checked)}
                  className="sr-only"
                />
                <span className="fork-toggle__track" aria-hidden="true">
                  <span className="fork-toggle__thumb" />
                </span>
                <span className="fork-toggle__label">
                  Include forks <span className="fork-toggle__count">{forkCount}</span>
                </span>
              </label>
            </div>
          </div>

          {chips.length > 0 ? (
            <div className="filter-chips" role="group" aria-label="Filter repositories by language or topic">
              <button
                type="button"
                className={`filter-chip glass-chip ${!effectiveFilter ? 'is-active' : ''}`}
                aria-pressed={!effectiveFilter}
                onClick={() => setActiveFilter(null)}
              >
                All
                <span className="filter-chip__count">{baseRepos.length}</span>
              </button>
              <AnimatePresence initial={false}>
                {visibleChips.map((chip) => {
                  const active = effectiveFilter?.key === chip.key;
                  return (
                    <motion.button
                      key={chip.key}
                      type="button"
                      layout
                      initial={reduced ? false : { opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={reduced ? undefined : { opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      className={`filter-chip glass-chip ${active ? 'is-active' : ''}`}
                      aria-pressed={active}
                      onClick={() => setActiveFilter(active ? null : chip.key)}
                    >
                      {chip.type === 'language' ? (
                        <span
                          className="lang-dot"
                          style={{ background: chip.color ?? '#8b86a3' }}
                          aria-hidden="true"
                        />
                      ) : (
                        <Hash size={13} aria-hidden="true" />
                      )}
                      {chip.label}
                      <span className="filter-chip__count">{chip.count}</span>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
              {chips.length > MAX_VISIBLE_CHIPS ? (
                <button
                  type="button"
                  className="filter-chip filter-chip--more glass-chip"
                  aria-expanded={chipsExpanded}
                  onClick={() => setChipsExpanded((value) => !value)}
                >
                  {chipsExpanded ? 'Less' : `More (${chips.length - MAX_VISIBLE_CHIPS})`}
                  <ChevronDown
                    size={14}
                    aria-hidden="true"
                    className={chipsExpanded ? 'is-rotated' : ''}
                  />
                </button>
              ) : null}
            </div>
          ) : null}

          <AnimatePresence initial={false}>
            {hasActiveFilters ? (
              <motion.div
                key="filter-summary"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.24, ease: 'easeOut' }}
                className="filter-summary-clip"
              >
                <div className="filter-summary glass-soft">
                  <div className="filter-summary__chips">
                    {query.trim() ? (
                      <button
                        type="button"
                        className="filter-chip filter-chip--active glass-chip"
                        onClick={() => setQuery('')}
                        aria-label={`Remove search filter ${query.trim()}`}
                      >
                        “{query.trim()}”
                        <X size={13} aria-hidden="true" />
                      </button>
                    ) : null}
                    {effectiveFilter ? (
                      <button
                        type="button"
                        className="filter-chip filter-chip--active glass-chip"
                        onClick={() => setActiveFilter(null)}
                        aria-label={`Remove ${effectiveFilter.label} filter`}
                      >
                        {effectiveFilter.type === 'topic' ? '#' : ''}
                        {effectiveFilter.label}
                        <X size={13} aria-hidden="true" />
                      </button>
                    ) : null}
                    {showForks ? (
                      <button
                        type="button"
                        className="filter-chip filter-chip--active glass-chip"
                        onClick={() => setShowForks(false)}
                        aria-label="Remove include forks filter"
                      >
                        Forks included
                        <X size={13} aria-hidden="true" />
                      </button>
                    ) : null}
                    {hidden.length > 0 ? (
                      <button
                        type="button"
                        className="filter-chip filter-chip--active glass-chip"
                        onClick={restoreHidden}
                      >
                        <EyeOff size={13} aria-hidden="true" />
                        {hidden.length} hidden locally · Show
                      </button>
                    ) : null}
                  </div>
                  <button type="button" className="text-btn" onClick={clearFilters}>
                    <RotateCcw size={14} aria-hidden="true" />
                    Clear filters
                  </button>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div className="repo-toolbar__status" role="status" aria-live="polite">
            <span>
              Showing <strong>{filtered.length}</strong> of <strong>{repos.length}</strong> public
              repositories
            </span>
            <span className="repo-toolbar__swipe-hint">Swipe a card sideways for quick actions</span>
            {hidden.length > 0 ? (
              <button type="button" className="text-btn" onClick={restoreHidden}>
                <EyeOff size={13} aria-hidden="true" />
                Show {hidden.length} hidden
              </button>
            ) : null}
          </div>
        </ScrollReveal>

        {refreshing ? (
          <div className="repo-grid repo-grid--loading" aria-hidden="true">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="glass repo-skeleton">
                <span className="glass-skeleton repo-skeleton__media" />
                <span className="glass-skeleton repo-skeleton__line repo-skeleton__line--sm" />
                <span className="glass-skeleton repo-skeleton__line repo-skeleton__line--lg" />
                <span className="glass-skeleton repo-skeleton__line" />
                <span className="glass-skeleton repo-skeleton__line repo-skeleton__line--md" />
              </div>
            ))}
          </div>
        ) : (
          <motion.div layout className="repo-grid" aria-busy={refreshing}>
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((repo, index) => (
                <RepoCard key={repo.id} repo={repo} index={index} onHide={hideRepo} />
              ))}
              {filtered.length === 0 ? (
                <motion.div
                  key="empty-repos"
                  layout
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.24, ease: 'easeOut' }}
                  className="empty-state glass panel-md repo-grid__empty"
                >
                  <span className="empty-state__icon glass-soft" aria-hidden="true">
                    <SearchX size={26} />
                  </span>
                  <h3>{emptyTitle}</h3>
                  <p>
                    {repos.length === 0
                      ? 'GitHub returned an empty repository list for this account. Nothing is filled in by hand.'
                      : 'Try a different search, clear the active filters, or bring back repositories hidden on this device.'}
                  </p>
                  <div className="empty-state__actions">
                    {hasActiveFilters ? (
                      <Magnetic variant="primary" onClick={clearFilters}>
                        <RotateCcw size={16} aria-hidden="true" />
                        Clear filters
                      </Magnetic>
                    ) : null}
                    {hidden.length > 0 ? (
                      <Magnetic variant="glass" onClick={restoreHidden}>
                        <EyeOff size={16} aria-hidden="true" />
                        Show {hidden.length} hidden
                      </Magnetic>
                    ) : null}
                    {repos.length === 0 ? (
                      <Magnetic variant="glass" onClick={onRefresh} disabled={refreshing}>
                        <RefreshCw size={16} className={refreshing ? 'spin' : ''} aria-hidden="true" />
                        Sync GitHub
                      </Magnetic>
                    ) : null}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </motion.div>
        )}

      </div>
    </section>
  );
}
