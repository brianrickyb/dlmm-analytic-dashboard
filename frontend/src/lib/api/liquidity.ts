import type { BuildTxResponse, PositionTransactionsResponse } from '../../types/liquidity';
import type { RebalancePlan } from '../rebalance';
import { request } from './client';

export interface PositionActionParams {
  poolAddress: string;
  positionAddress: string;
  userPublicKey: string;
}

export function buildClaimFeesTx(params: PositionActionParams): Promise<PositionTransactionsResponse> {
  return request('/api/liquidity/claim-fees', {
    fallback: 'Failed to prepare the fee claim.',
    init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) },
  });
}

export function fetchRebalancePlan(params: PositionActionParams, signal?: AbortSignal): Promise<RebalancePlan> {
  return request('/api/liquidity/rebalance-plan', {
    fallback: 'Failed to prepare the rebalance.',
    signal,
    init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) },
  });
}

export function buildWithdrawTx(params: PositionActionParams & { bps: number; claimAndClose: boolean }): Promise<PositionTransactionsResponse> {
  return request('/api/liquidity/withdraw', {
    fallback: 'Failed to prepare the withdrawal.',
    init: { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) },
  });
}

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
