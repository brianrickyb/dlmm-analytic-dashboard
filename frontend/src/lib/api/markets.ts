import type { MarketSignalResponse, PriceRow } from '../../types/market';
import { request } from './client';

export function fetchMarketSignal(symbol: string, signal?: AbortSignal): Promise<MarketSignalResponse> {
  return request<MarketSignalResponse>(`/api/markets/${encodeURIComponent(symbol)}/signal`, { fallback: 'Failed to load market signal.', signal });
}

export async function fetchMarketHistory(symbol: string, signal?: AbortSignal): Promise<PriceRow[]> {
  const body = await request<{ history?: PriceRow[] }>(`/api/markets/${encodeURIComponent(symbol)}/history`, {
    fallback: 'Failed to load price history.',
    signal,
  });
  return body.history ?? [];
}
