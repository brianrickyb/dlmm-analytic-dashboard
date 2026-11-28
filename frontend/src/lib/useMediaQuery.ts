import { useSyncExternalStore } from 'react';

/**
 * Live `matchMedia` result. Lets components render only the layout that is actually visible,
 * instead of rendering both a mobile and a desktop tree and hiding one with CSS.
 * Falls back to `fallback` where matchMedia doesn't exist (jsdom, SSR).
 */
export function useMediaQuery(query: string, fallback = true): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {};
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : fallback),
    () => fallback,
  );
}

/** Tailwind's `sm` / `md` breakpoints, kept in one place for JS-side layout decisions. */
export const SM_UP = '(min-width: 640px)';
export const MD_UP = '(min-width: 768px)';
