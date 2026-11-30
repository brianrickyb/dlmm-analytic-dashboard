import { describe, expect, it } from 'vitest';
import { coinCategories, poolHasCoin } from './poolCategories';
import type { PoolWithStats } from '../types/pool';

const tok = (symbol: string, mint = `${symbol}-mint`) => ({ mintAddress: mint, symbol, name: symbol, decimals: 6 });
function pool(id: string, x: ReturnType<typeof tok>, y: ReturnType<typeof tok>, tvl = 100): PoolWithStats {
  return { id, poolAddress: id, name: `${x.symbol}-${y.symbol}`, tokenX: x, tokenY: y, binStep: 10, baseFeeBps: 10, isActive: true,
    stats: { poolId: id, snapshotAt: '', tvlUsd: tvl, volume24hUsd: 0, fees24hUsd: 0, feeApr24h: 0, currentPrice: 1 } };
}
const SOL = tok('SOL'); const USDC = tok('USDC'); const JUP = tok('JUP'); const BONK = tok('BONK');
const pools = [pool('a', SOL, USDC, 500), pool('b', JUP, SOL, 50), pool('c', BONK, SOL, 10), pool('d', JUP, USDC, 20)];

describe('coinCategories', () => {
  it('ranks coins by how many pools they appear in, then by TVL', () => {
    const cats = coinCategories(pools);
    expect(cats.map((c) => [c.symbol, c.poolCount])).toEqual([['SOL', 3], ['USDC', 2], ['JUP', 2], ['BONK', 1]]);
  });

  it('keys categories by mint so a copycat symbol is a different coin', () => {
    const fake = tok('SOL', 'fake-mint');
    const cats = coinCategories([...pools, pool('e', fake, USDC)]);
    expect(cats.filter((c) => c.symbol === 'SOL')).toHaveLength(2);
  });

  it('honours the limit', () => {
    expect(coinCategories(pools, 2)).toHaveLength(2);
  });
});

describe('poolHasCoin', () => {
  it('matches either side of the pair by mint', () => {
    expect(pools.filter((p) => poolHasCoin(p, 'JUP-mint')).map((p) => p.id)).toEqual(['b', 'd']);
  });
});
