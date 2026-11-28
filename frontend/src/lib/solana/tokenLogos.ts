import { useEffect, useSyncExternalStore } from 'react';

/**
 * Token logo lookup by mint, via Jupiter's public token API. Requests made in the same tick are
 * batched into one call (the Pools table asks for ~100 mints at once), results are cached in
 * memory and sessionStorage, and a miss is cached as `null` so we never re-ask for it.
 */
const ENDPOINT = 'https://lite-api.jup.ag/tokens/v2/search';
const STORAGE_KEY = 'meridian-token-logos-v1';
const BATCH_LIMIT = 100;

type Entry = string | null; // url, or null = known to have no logo

const cache = new Map<string, Entry>();
const inFlight = new Set<string>();
const queued = new Set<string>();
const listeners = new Set<() => void>();
let flushScheduled = false;

// Loaded lazily on first use rather than at import, so parsing it isn't on the startup path.
let persistedLoaded = false;
function loadPersisted() {
  if (persistedLoaded) return;
  persistedLoaded = true;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    for (const [mint, url] of Object.entries(JSON.parse(raw) as Record<string, Entry>)) cache.set(mint, url);
  } catch {
    // corrupt or unavailable storage — start empty
  }
}

// Coalesce writes: several batches finishing close together serialize the map once.
let persistTimer: ReturnType<typeof setTimeout> | undefined;
function persist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(writePersisted, 500);
}
function writePersisted() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)));
  } catch {
    // quota / disabled — memory cache still works
  }
}

function notify() {
  for (const l of listeners) l();
}

// Only accept https image URLs from the API — never render arbitrary schemes into <img src>.
function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

async function fetchBatch(mints: string[]) {
  try {
    const res = await fetch(`${ENDPOINT}?query=${encodeURIComponent(mints.join(','))}`);
    if (!res.ok) throw new Error(String(res.status));
    const body = (await res.json()) as Array<{ id?: string; icon?: string; logoURI?: string }>;
    const found = new Map<string, string | null>();
    for (const t of Array.isArray(body) ? body : []) {
      if (t.id) found.set(t.id, safeUrl(t.icon ?? t.logoURI));
    }
    for (const m of mints) cache.set(m, found.get(m) ?? null);
    persist();
  } catch {
    // Network failure: don't poison the cache — leave them unknown so a later render can retry.
  } finally {
    for (const m of mints) inFlight.delete(m);
    notify();
  }
}

function flush() {
  flushScheduled = false;
  const mints = [...queued];
  queued.clear();
  for (let i = 0; i < mints.length; i += BATCH_LIMIT) void fetchBatch(mints.slice(i, i + BATCH_LIMIT));
}

function request(mint: string) {
  loadPersisted();
  if (cache.has(mint) || inFlight.has(mint) || queued.has(mint)) return;
  queued.add(mint);
  inFlight.add(mint);
  if (!flushScheduled) {
    flushScheduled = true;
    queueMicrotask(flush);
  }
}

function subscribe(listener: () => void) {
  loadPersisted();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Logo URL for a mint: `undefined` while loading, `null` when there is none. */
export function useTokenLogo(mint: string | undefined, knownUrl?: string): string | null | undefined {
  const url = useSyncExternalStore(subscribe, () => (mint ? cache.get(mint) : null));
  const needsFetch = Boolean(mint && !knownUrl && url === undefined);
  useEffect(() => {
    if (needsFetch && mint) request(mint);
  }, [needsFetch, mint]);
  if (knownUrl) return safeUrl(knownUrl);
  if (!mint) return null;
  return url;
}
