import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useAsync } from './useAsync';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useAsync', () => {
  it('goes loading → ready with the resolved data', async () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve(42), []));
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toBe(42);
    expect(result.current.error).toBeUndefined();
  });

  it('exposes the thrown error and its message, falling back when it has none', async () => {
    class Boom extends Error {}
    const { result } = renderHook(() => useAsync(() => Promise.reject(new Boom('kaput')), []));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBe('kaput');
    expect(result.current.rawError).toBeInstanceOf(Boom);

    const { result: r2 } = renderHook(() => useAsync(() => Promise.reject('nope'), [], { fallbackError: 'Generic.' }));
    await waitFor(() => expect(r2.current.status).toBe('error'));
    expect(r2.current.error).toBe('Generic.');
  });

  it('aborts the superseded request and ignores its late result', async () => {
    const first = deferred<string>();
    const second = deferred<string>();
    const signals: AbortSignal[] = [];
    const load = vi.fn((signal: AbortSignal) => {
      signals.push(signal);
      return signals.length === 1 ? first.promise : second.promise;
    });

    const { result, rerender } = renderHook(({ id }) => useAsync(load, [id]), { initialProps: { id: 'a' } });
    rerender({ id: 'b' });
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);

    await act(async () => second.resolve('B'));
    await act(async () => first.resolve('A (stale)'));
    expect(result.current.data).toBe('B');
  });

  it('aborts the in-flight request on unmount', () => {
    let seen: AbortSignal | undefined;
    const { unmount } = renderHook(() =>
      useAsync((signal) => {
        seen = signal;
        return new Promise(() => {});
      }, []),
    );
    unmount();
    expect(seen?.aborted).toBe(true);
  });

  it('retry re-runs the loader', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('flaky')).mockResolvedValueOnce('ok');
    const { result } = renderHook(() => useAsync(load, []));
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.data).toBe('ok');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('with a cacheKey, a remount renders cached data immediately and revalidates in the background', async () => {
    const load = vi.fn().mockResolvedValueOnce('v1').mockResolvedValueOnce('v2');
    const first = renderHook(() => useAsync(load, [], { cacheKey: 'k' }));
    await waitFor(() => expect(first.result.current.data).toBe('v1'));
    first.unmount();

    const second = renderHook(() => useAsync(load, [], { cacheKey: 'k' }));
    // No skeleton flash: ready with the cached value on the very first render.
    expect(second.result.current.status).toBe('ready');
    expect(second.result.current.data).toBe('v1');
    await waitFor(() => expect(second.result.current.data).toBe('v2'));
  });

  it('keeps showing cached data when the background revalidation fails', async () => {
    const load = vi.fn().mockResolvedValueOnce('cached').mockRejectedValueOnce(new Error('offline'));
    const first = renderHook(() => useAsync(load, [], { cacheKey: 'k2' }));
    await waitFor(() => expect(first.result.current.data).toBe('cached'));
    first.unmount();

    const second = renderHook(() => useAsync(load, [], { cacheKey: 'k2' }));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(second.result.current.status).toBe('ready');
    expect(second.result.current.data).toBe('cached');
  });
});
