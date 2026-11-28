import type { Position, PositionCostBasis } from '../../types/liquidity';
import { request } from './client';

export async function fetchPositions(wallet: string, signal?: AbortSignal): Promise<Position[]> {
  const body = await request<{ positions: Position[] }>('/api/positions', { query: { wallet }, fallback: 'Failed to load positions.', signal });
  return body.positions;
}

export interface CostBasisResponse {
  available: boolean;
  costBasis?: PositionCostBasis;
}

export function fetchPositionCostBasis(positionAddress: string, poolAddress: string, signal?: AbortSignal): Promise<CostBasisResponse> {
  return request<CostBasisResponse>(`/api/positions/${encodeURIComponent(positionAddress)}/cost-basis`, {
    query: { pool: poolAddress },
    fallback: 'Failed to load position P&L.',
    signal,
  });
}
