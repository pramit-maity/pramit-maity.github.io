'use client';

import { useSyncExternalStore } from 'react';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

function subscribe(query: string) {
  return (onStoreChange: () => void) => {
    if (typeof window === 'undefined') return () => undefined;
    const media = window.matchMedia(query);
    media.addEventListener('change', onStoreChange);
    return () => media.removeEventListener('change', onStoreChange);
  };
}

function getSnapshot(query: string) {
  return () => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false);
}

const getServerSnapshot = () => false;

export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe(REDUCED_QUERY),
    getSnapshot(REDUCED_QUERY),
    getServerSnapshot,
  );
}

export function usePointerFine(): boolean {
  return useSyncExternalStore(
    subscribe(FINE_POINTER_QUERY),
    getSnapshot(FINE_POINTER_QUERY),
    getServerSnapshot,
  );
}
