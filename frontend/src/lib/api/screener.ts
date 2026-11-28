import type { MajorsResponse, TrendingCoin, PumpCandidate } from '../../types/screener';
import { request } from './client';

export function fetchMajors(signal?: AbortSignal): Promise<MajorsResponse> {
  return request<MajorsResponse>('/api/screener/majors', { fallback: 'Failed to load market positioning.', signal });
}

export async function fetchTrending(signal?: AbortSignal): Promise<TrendingCoin[]> {
  const body = await request<{ coins: TrendingCoin[] }>('/api/screener/trending', { fallback: 'Failed to load trending coins.', signal });
  return body.coins;
}

export async function fetchPumpWatch(signal?: AbortSignal): Promise<PumpCandidate[]> {
  const body = await request<{ items: PumpCandidate[] }>('/api/screener/pump-watch', { fallback: 'Failed to load pump watch.', signal });
  return body.items;
}
