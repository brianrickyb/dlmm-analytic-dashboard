import { expectedMove, PRESET_SIGMAS, type Preset } from './rangePlanner';

/** Server response from POST /api/liquidity/rebalance-plan. Amounts are raw base units. */
export interface RebalancePlan {
  activeBinId: number;
  binStep: number;
  decimalsX: number;
  decimalsY: number;
  lowerBinId: number;
  upperBinId: number;
  amountX: string;
  amountY: string;
}

/**
 * One add-liquidity transaction can cover 26 bins (an id delta of 25), so a centred range gets at
 * most 12 bins either side of the active bin, and a one-sided range at most 24 bins on one side.
 */
export const MAX_BINS_PER_SIDE = 12;

/** Used when a pool has no price history (every devnet pool), so a width can't come from volatility. */
const FIXED_BINS_PER_SIDE: Record<Preset, number> = { narrow: 3, recommended: 6, wide: 12 };

export type RangeShape = 'centred' | 'above' | 'below';

export interface RebalanceTarget {
  activeBinId: number;
  minBinId: number;
  maxBinId: number;
  shape: RangeShape;
  /** Where the width came from: the pool's volatility or the fixed fallback. */
  source: 'volatility' | 'bins';
  /** True when the volatility-based width was cut to fit one transaction. */
  capped: boolean;
}

/** Same formula as the backend's getPricePerToken: token X priced in token Y. */
export function binPrice(binId: number, plan: Pick<RebalancePlan, 'binStep' | 'decimalsX' | 'decimalsY'>): number {
  return Math.pow(1 + plan.binStep / 10_000, binId) * Math.pow(10, plan.decimalsX - plan.decimalsY);
}

function binsPerSide(plan: RebalancePlan, preset: Preset, dailyVol: number | null): { bins: number; capped: boolean } {
  if (dailyVol === null || dailyVol <= 0) return { bins: FIXED_BINS_PER_SIDE[preset], capped: false };
  // Same band as the Range Planner preset: ±max(σ7·k, 0.5%) in log space.
  const halfWidth = Math.max(expectedMove(dailyVol) * PRESET_SIGMAS[preset], 0.005);
  const raw = Math.ceil(halfWidth / Math.log(1 + plan.binStep / 10_000));
  return { bins: Math.min(Math.max(raw, 1), MAX_BINS_PER_SIDE), capped: raw > MAX_BINS_PER_SIDE };
}

/**
 * The new range for a no-swap rebalance. DLMM only accepts token X at or above the active bin and
 * token Y at or below it, so a single-token position is placed entirely on the side that can hold
 * it — with twice the per-side width, so the total width matches the centred preset.
 */
export function rebalanceTarget(plan: RebalancePlan, preset: Preset, dailyVol: number | null): RebalanceTarget {
  const { bins, capped } = binsPerSide(plan, preset, dailyVol);
  const hasX = BigInt(plan.amountX) > 0n;
  const hasY = BigInt(plan.amountY) > 0n;
  const active = plan.activeBinId;
  const shape: RangeShape = hasX && !hasY ? 'above' : hasY && !hasX ? 'below' : 'centred';
  const [minBinId, maxBinId] =
    shape === 'above' ? [active, active + 2 * bins] : shape === 'below' ? [active - 2 * bins, active] : [active - bins, active + bins];
  return { activeBinId: active, minBinId, maxBinId, shape, source: dailyVol && dailyVol > 0 ? 'volatility' : 'bins', capped };
}

/**
 * Withdrawals round down, so re-depositing the exact quoted amount can fail by a unit. Keep a
 * 0.1% + 1 unit margin; the remainder stays in the wallet.
 */
export function depositAmount(raw: string): string {
  const value = BigInt(raw);
  if (value === 0n) return '0';
  const result = value - value / 1000n - 1n;
  return (result > 0n ? result : 0n).toString();
}

export function toUiAmount(raw: string, decimals: number): number {
  return Number(raw) / 10 ** decimals;
}
