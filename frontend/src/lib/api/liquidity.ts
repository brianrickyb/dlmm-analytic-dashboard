import type { BuildTxResponse } from '../../types/liquidity';
import { request } from './client';

export function buildAddLiquidityTx(params: {
  poolAddress: string;
  amountX: string;
  amountY: string;
  minBinId: number;
  maxBinId: number;
  userPublicKey: string;
}): Promise<BuildTxResponse> {
  return request<BuildTxResponse>('/api/liquidity/build-tx', {
    fallback: 'Failed to build the transaction.',
    init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) },
  });
}
