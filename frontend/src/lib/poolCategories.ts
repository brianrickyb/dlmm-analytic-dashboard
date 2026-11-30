import type { PoolWithStats, Token } from '../types/pool';

export interface CoinCategory {
  mint: string;
  symbol: string;
  token: Token;
  poolCount: number;
  tvlUsd: number;
}

/**
 * Coins to filter the pool list by, most common first. Meteora has no category tags, so these come
 * from the pools themselves. Keyed by mint, not symbol: anyone can mint a token called "SOL".
 */
export function coinCategories(pools: PoolWithStats[], limit = 10): CoinCategory[] {
  const byMint = new Map<string, CoinCategory>();
  for (const pool of pools) {
    for (const token of [pool.tokenX, pool.tokenY]) {
      const entry = byMint.get(token.mintAddress) ?? { mint: token.mintAddress, symbol: token.symbol, token, poolCount: 0, tvlUsd: 0 };
      entry.poolCount += 1;
      entry.tvlUsd += pool.stats.tvlUsd;
      byMint.set(token.mintAddress, entry);
    }
  }
  return [...byMint.values()].sort((a, b) => b.poolCount - a.poolCount || b.tvlUsd - a.tvlUsd).slice(0, limit);
}

export function poolHasCoin(pool: PoolWithStats, mint: string): boolean {
  return pool.tokenX.mintAddress === mint || pool.tokenY.mintAddress === mint;
}
