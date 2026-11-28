import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export type AsyncStatus = 'loading' | 'error' | 'ready';

export interface AsyncState<T> {
  status: AsyncStatus;
  data: T | undefined;
  /** Display message for the failure (falls back to the caller's generic message). */
  error: string | undefined;
  /** The thrown value itself, for `instanceof` checks (e.g. NotFoundError). */
  rawError: unknown;
  /** Re-run the loader (Retry buttons). */
  retry: () => void;
}

interface AsyncOptions {
  /** Generic message when the error carries none. */
  fallbackError?: string;
  /**
   * Cache the last result under this key for the session. A remount with a cached value renders
   * it immediately and revalidates in the background, instead of flashing a skeleton again
   * (e.g. Pools → Pool detail → back).
   */
  cacheKey?: string;
}

const cache = new Map<string, unknown>();

/** Drop every cached result (tests call this between cases so data never leaks across them). */
export function clearAsyncCache() {
  cache.clear();
}

/**
 * Runs `load` on mount and whenever `deps` change. Each run gets an AbortSignal that is aborted
 * when the run is superseded or the component unmounts, so stale requests stop downloading
 * instead of just having their results ignored.
 */
export function useAsync<T>(load: (signal: AbortSignal) => Promise<T>, deps: DependencyList, options: AsyncOptions = {}): AsyncState<T> {
  const { fallbackError = 'Something went wrong.', cacheKey } = options;
  const cached = cacheKey !== undefined && cache.has(cacheKey) ? (cache.get(cacheKey) as T) : undefined;

  const [status, setStatus] = useState<AsyncStatus>(cached !== undefined ? 'ready' : 'loading');
  const [data, setData] = useState<T | undefined>(cached);
  const [rawError, setRawError] = useState<unknown>(undefined);
  const [attempt, setAttempt] = useState(0);

  // Keep the latest loader without making it an effect dependency — callers pass inline lambdas.
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    const controller = new AbortController();
    const hit = cacheKey !== undefined && cache.has(cacheKey);
    if (hit) {
      setData(cache.get(cacheKey) as T);
      setStatus('ready');
    } else {
      setStatus('loading');
    }
    setRawError(undefined);

    loadRef
      .current(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (cacheKey !== undefined) cache.set(cacheKey, result);
        setData(result);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        // A failed background revalidation keeps showing the cached data rather than an error.
        if (hit) return;
        setRawError(err);
        setStatus('error');
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, cacheKey, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const error = status === 'error' ? (rawError instanceof Error && rawError.message ? rawError.message : fallbackError) : undefined;

  return { status, data, error, rawError, retry };
}
