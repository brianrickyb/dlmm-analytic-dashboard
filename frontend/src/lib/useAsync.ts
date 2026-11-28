import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export type AsyncStatus = 'loading' | 'error' | 'ready';

export interface AsyncState<T> {
  status: AsyncStatus;
  data: T | undefined;
  error: string | undefined;
  /** Re-run the loader (Retry buttons). */
  retry: () => void;
}

/**
 * Runs `load` on mount and whenever `deps` change, ignoring results from superseded runs.
 * Replaces the hand-rolled status/requestId/cancelled effect each page used to repeat.
 */
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList, fallbackError = 'Something went wrong.'): AsyncState<T> {
  const [status, setStatus] = useState<AsyncStatus>('loading');
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  // Keep the latest loader without making it an effect dependency — callers pass inline lambdas.
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setError(undefined);
    loadRef
      .current()
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error && err.message ? err.message : fallbackError);
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { status, data, error, retry };
}
