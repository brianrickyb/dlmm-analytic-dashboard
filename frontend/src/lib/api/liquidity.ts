import type { BuildTxResponse } from '../../types/liquidity';
import { request } from './client';

export function buildAddLiquidityTx(params: {
  poolAddress: string;
  amountX: string;
  amountY: string;
  minBinId: number;
  maxBinId: number;
  userPublicKey: string;
  /** Max slippage in basis points (100 = 1%); the backend defaults to 100 when omitted. */
  slippageBps?: number;
}): Promise<BuildTxResponse> {
  return request<BuildTxResponse>('/api/liquidity/build-tx', {
    fallback: 'Failed to build the transaction.',
    init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) },
  });
}
