import type { PoolSnapshot, PoolTokenNews, PoolWithStats } from '../../types/pool';
import { NotFoundError, request } from './client';

/** Kept as a named alias so pages can `instanceof` a pool-specific "not found". */
export { NotFoundError as PoolNotFoundError };

export async function fetchPools(signal?: AbortSignal): Promise<PoolWithStats[]> {
  const body = await request<{ pools: PoolWithStats[] }>('/api/pools', { fallback: 'Failed to load pools.', signal });
  return body.pools;
}

/** Meteora-wide search (symbol, name or address) beyond the curated list. */
export async function searchPools(query: string, signal?: AbortSignal): Promise<PoolWithStats[]> {
  const body = await request<{ pools: PoolWithStats[] }>('/api/pools/search', { query: { q: query }, fallback: 'Pool search failed.', signal });
  return body.pools;
}

export async function fetchPool(poolAddress: string, signal?: AbortSignal): Promise<PoolWithStats> {
  const body = await request<{ pool: PoolWithStats }>(`/api/pools/${encodeURIComponent(poolAddress)}`, { fallback: 'Failed to load pool.', signal });
  return body.pool;
}

export async function fetchPoolHistory(poolAddress: string, days = 90, signal?: AbortSignal): Promise<PoolSnapshot[]> {
  const body = await request<{ snapshots: PoolSnapshot[] }>(`/api/pools/${encodeURIComponent(poolAddress)}/history`, {
    query: { days },
    fallback: 'Failed to load pool history.',
    signal,
  });
  return body.snapshots;
}

export async function fetchPoolNews(poolAddress: string, signal?: AbortSignal): Promise<PoolTokenNews[]> {
  const body = await request<{ tokens: PoolTokenNews[] }>(`/api/pools/${encodeURIComponent(poolAddress)}/news`, {
    fallback: 'Failed to load related news.',
    signal,
  });
  return body.tokens;
}

export interface PoolPricePoint {
  date: string;
  close: number;
}

/** Daily closes (token X priced in token Y) — independent of our TVL snapshots. */
export async function fetchPoolPrices(poolAddress: string, days = 90, signal?: AbortSignal): Promise<PoolPricePoint[]> {
  const body = await request<{ prices: PoolPricePoint[] }>(`/api/pools/${encodeURIComponent(poolAddress)}/prices`, {
    query: { days },
    fallback: 'Failed to load price history.',
    signal,
  });
  return body.prices;
}
