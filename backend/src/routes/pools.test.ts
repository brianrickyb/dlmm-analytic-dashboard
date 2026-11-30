import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { registerPoolsRoutes } from './pools.js';
import { MeteoraUnavailableError } from '../services/meteora.js';

function fakePool(poolAddress: string) {
  return { id: poolAddress, poolAddress, name: 'FOO-BAR', tokenX: {} as any, tokenY: {} as any, binStep: 20, baseFeeBps: 3, isActive: true, stats: { poolId: poolAddress, snapshotAt: '2026-08-10T00:00:00Z', tvlUsd: 1_000_000, volume24hUsd: 200_000, fees24hUsd: 100, feeApr24h: 36.5, currentPrice: 1.5 } };
}

function fakePoolWithTokens(poolAddress: string, tokenXSymbol: string, tokenYSymbol: string) {
  return {
    id: poolAddress,
    poolAddress,
    name: `${tokenXSymbol}-${tokenYSymbol}`,
    tokenX: { mintAddress: 'x', symbol: tokenXSymbol, name: tokenXSymbol, decimals: 9 },
    tokenY: { mintAddress: 'y', symbol: tokenYSymbol, name: tokenYSymbol, decimals: 6 },
    binStep: 20,
    baseFeeBps: 3,
    isActive: true,
    stats: { poolId: poolAddress, snapshotAt: '2026-08-10T00:00:00Z', tvlUsd: 1_000_000, volume24hUsd: 200_000, fees24hUsd: 100, feeApr24h: 36.5, currentPrice: 1.5 },
  };
}

describe('GET /api/pools', () => {
  it('returns the curated pool list on success', async () => {
    const app = Fastify();
    const pools = [fakePool('A')];
    const meteoraService = { getPools: vi.fn().mockResolvedValue(pools), getPoolByAddress: vi.fn(), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ pools });
  });

  it('returns 503 when Meteora is unavailable', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn().mockRejectedValue(new MeteoraUnavailableError('down')), getPoolByAddress: vi.fn(), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ error: 'Pool data is unavailable right now.' });
  });
});

describe('GET /api/pools/:poolAddress', () => {
  it('returns the pool when found', async () => {
    const app = Fastify();
    const pool = fakePool('A');
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(pool), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/A' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ pool });
  });

  it('returns 404 when the pool is not in the curated set', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(null), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/NOPE' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: 'Pool not found.' });
  });
});

describe('GET /api/pools/:poolAddress/history', () => {
  it('returns snapshots when the pool is found', async () => {
    const app = Fastify();
    const pool = fakePool('A');
    const snapshots = [{ poolId: 'A', snapshotAt: '2026-08-09T00:00:00.000Z', tvlUsd: 1, volume24hUsd: 1, fees24hUsd: 1, feeApr24h: 1, currentPrice: 1 }];
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(pool), getPoolHistory: vi.fn().mockResolvedValue(snapshots), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/A/history?days=30' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ snapshots });
    expect(meteoraService.getPoolHistory).toHaveBeenCalledWith('A', 30);
  });

  it('defaults days to 90 when not provided', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(fakePool('A')), getPoolHistory: vi.fn().mockResolvedValue([]), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    await app.inject({ method: 'GET', url: '/api/pools/A/history' });

    expect(meteoraService.getPoolHistory).toHaveBeenCalledWith('A', 90);
  });

  it('returns 400 for an out-of-range days value', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn(), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/A/history?days=9999' });

    expect(response.statusCode).toBe(400);
  });

  it('returns 404 when the pool is not found', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(null), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/NOPE/history' });

    expect(response.statusCode).toBe(404);
  });
});

describe('GET /api/pools/:poolAddress/news', () => {
  it('returns grouped articles for each non-stablecoin token', async () => {
    const app = Fastify();
    const pool = fakePoolWithTokens('A', 'SOL', 'JUP');
    const solArticles = [{ title: 'SOL rallies', url: 'https://example.com/sol', publishedAt: '2026-08-09T00:00:00Z' }];
    const jupArticles: { title: string; url: string; publishedAt: string }[] = [];
    const cryptoPanicService = {
      getRecentNewsForToken: vi.fn((symbol: string) => Promise.resolve(symbol === 'SOL' ? solArticles : jupArticles)),
    };
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(pool), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService, cryptoPanicService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/A/news' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      tokens: [
        { symbol: 'SOL', articles: solArticles },
        { symbol: 'JUP', articles: jupArticles },
      ],
    });
  });

  it('skips a stablecoin token in the pool', async () => {
    const app = Fastify();
    const pool = fakePoolWithTokens('A', 'SOL', 'USDC');
    const cryptoPanicService = { getRecentNewsForToken: vi.fn().mockResolvedValue([]) };
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(pool), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService, cryptoPanicService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/A/news' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ tokens: [{ symbol: 'SOL', articles: [] }] });
    expect(cryptoPanicService.getRecentNewsForToken).toHaveBeenCalledTimes(1);
    expect(cryptoPanicService.getRecentNewsForToken).toHaveBeenCalledWith('SOL');
  });

  it('returns an empty tokens array when both pool tokens are stablecoins', async () => {
    const app = Fastify();
    const pool = fakePoolWithTokens('A', 'USDC', 'USDT');
    const cryptoPanicService = { getRecentNewsForToken: vi.fn() };
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(pool), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService, cryptoPanicService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/A/news' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ tokens: [] });
    expect(cryptoPanicService.getRecentNewsForToken).not.toHaveBeenCalled();
  });

  it('returns 404 when the pool is not found', async () => {
    const app = Fastify();
    const cryptoPanicService = { getRecentNewsForToken: vi.fn() };
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(null), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService, cryptoPanicService });

    const response = await app.inject({ method: 'GET', url: '/api/pools/NOPE/news' });

    expect(response.statusCode).toBe(404);
    expect(cryptoPanicService.getRecentNewsForToken).not.toHaveBeenCalled();
  });
});

describe('GET /api/pools/:poolAddress/prices', () => {
  it('returns daily closes for a known pool', async () => {
    const app = Fastify();
    const prices = [{ date: '2026-11-27', close: 145.8 }];
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(fakePool('A')), getPoolHistory: vi.fn(), getPoolPrices: vi.fn().mockResolvedValue(prices), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });
    const response = await app.inject({ method: 'GET', url: '/api/pools/A/prices?days=60' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ prices });
    expect(meteoraService.getPoolPrices).toHaveBeenCalledWith('A', 60);
  });

  it('404s for an unknown pool without calling upstream', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn().mockResolvedValue(null), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });
    const response = await app.inject({ method: 'GET', url: '/api/pools/NOPE/prices' });
    expect(response.statusCode).toBe(404);
    expect(meteoraService.getPoolPrices).not.toHaveBeenCalled();
  });

  it('rejects an out-of-range days value', async () => {
    const app = Fastify();
    const meteoraService = { getPools: vi.fn(), getPoolByAddress: vi.fn(), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools: vi.fn() };
    registerPoolsRoutes(app, { meteoraService });
    expect((await app.inject({ method: 'GET', url: '/api/pools/A/prices?days=999' })).statusCode).toBe(400);
  });
});

describe('GET /api/pools/search', () => {
  function service(searchPools = vi.fn().mockResolvedValue([fakePool('S')])) {
    return { getPools: vi.fn(), getPoolByAddress: vi.fn(), getPoolHistory: vi.fn(), getPoolPrices: vi.fn(), searchPools };
  }
  it('returns matching pools', async () => {
    const app = Fastify();
    const meteoraService = service();
    registerPoolsRoutes(app, { meteoraService });
    const response = await app.inject({ method: 'GET', url: '/api/pools/search?q=%20jup%20' });
    expect(response.statusCode).toBe(200);
    expect(response.json().pools).toHaveLength(1);
    expect(meteoraService.searchPools).toHaveBeenCalledWith('jup');
    expect(meteoraService.getPoolByAddress).not.toHaveBeenCalled();
  });
  it.each(['', 'a', 'x'.repeat(65), 'ab%0Acd'])('rejects q=%j before any upstream call', async (q) => {
    const app = Fastify();
    const meteoraService = service();
    registerPoolsRoutes(app, { meteoraService });
    const response = await app.inject({ method: 'GET', url: `/api/pools/search?q=${q}` });
    expect(response.statusCode).toBe(400);
    expect(meteoraService.searchPools).not.toHaveBeenCalled();
  });
  it('returns 503 when Meteora search is down', async () => {
    const app = Fastify();
    registerPoolsRoutes(app, { meteoraService: service(vi.fn().mockRejectedValue(new MeteoraUnavailableError('down'))) });
    expect((await app.inject({ method: 'GET', url: '/api/pools/search?q=jup' })).statusCode).toBe(503);
  });
});
