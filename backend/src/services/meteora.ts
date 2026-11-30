import { createSupabaseAdmin } from '../lib/supabaseAdmin.js';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface Token {
  mintAddress: string;
  symbol: string;
  name: string;
  decimals: number;
}

export interface Pool {
  id: string;
  poolAddress: string;
  name: string;
  tokenX: Token;
  tokenY: Token;
  binStep: number;
  baseFeeBps: number;
  isActive: boolean;
}

export interface PoolLatestStats {
  poolId: string;
  snapshotAt: string;
  tvlUsd: number;
  volume24hUsd: number;
  fees24hUsd: number;
  feeApr24h: number;
  currentPrice: number;
}

export interface PoolWithStats extends Pool {
  stats: PoolLatestStats;
}

export interface PoolSnapshot {
  poolId: string;
  snapshotAt: string;
  tvlUsd: number;
  volume24hUsd: number;
  fees24hUsd: number;
  feeApr24h: number;
  currentPrice: number;
}

export class MeteoraUnavailableError extends Error {}

/** One daily close (price of token X in token Y). */
export interface PricePoint {
  date: string;
  close: number;
}

export interface MeteoraServiceDeps {
  fetchImpl?: typeof fetch;
  now?: () => number;
  cacheTtlMs?: number;
  historyCacheTtlMs?: number;
  supabaseAdmin?: SupabaseClient;
  /** Max wait for the pool_tvl_daily query before treating TVL as unavailable. */
  tvlTimeoutMs?: number;
  /** After a TVL failure, skip the query for this long instead of re-waiting on every request. */
  tvlBackoffMs?: number;
  logger?: { warn: (msg: string) => void };
}

const DEFAULT_CACHE_TTL_MS = 60 * 1000;
const DEFAULT_HISTORY_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_TVL_TIMEOUT_MS = 3000;
const DEFAULT_TVL_BACKOFF_MS = 60 * 1000;
const METEORA_BASE_URL = 'https://dlmm.datapi.meteora.ag';
const MIN_TVL_USD = 100_000;
const MIN_VOLUME_24H_USD = 10_000;
// Every pool that passes the quality filter (about 100 today) — Meteora's max page size.
const CURATED_POOL_COUNT = 100;
const PAGE_SIZE = 100;
// Search reaches the long tail, but not dust: a pool under this TVL can't absorb a deposit sensibly.
const SEARCH_MIN_TVL_USD = 1_000;
const SEARCH_PAGE_SIZE = 20;
// Bounded per-key caches so arbitrary addresses/queries can't grow memory without limit.
const MAX_CACHE_ENTRIES = 500;
const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isPoolAddress(value: string): boolean {
  return BASE58_ADDRESS.test(value);
}

function setBounded<K, V>(map: Map<K, V>, key: K, value: V) {
  map.delete(key);
  map.set(key, value);
  if (map.size > MAX_CACHE_ENTRIES) map.delete(map.keys().next().value as K);
}

function parseToken(raw: unknown): Token | null {
  const t = raw as Record<string, unknown> | undefined;
  if (typeof t?.address !== 'string' || typeof t?.symbol !== 'string' || typeof t?.name !== 'string' || typeof t?.decimals !== 'number') {
    return null;
  }
  return { mintAddress: t.address, symbol: t.symbol, name: t.name, decimals: t.decimals };
}

function parsePoolWithStats(raw: unknown): PoolWithStats | null {
  const p = raw as Record<string, unknown>;
  const address = p.address;
  const name = p.name;
  const createdAt = p.created_at;
  const tokenX = parseToken(p.token_x);
  const tokenY = parseToken(p.token_y);
  const poolConfig = p.pool_config as Record<string, unknown> | undefined;
  const binStep = poolConfig?.bin_step;
  const baseFeePct = poolConfig?.base_fee_pct;
  const tvl = Number(p.tvl);
  const currentPrice = Number(p.current_price);
  const volume = p.volume as Record<string, unknown> | undefined;
  const fees = p.fees as Record<string, unknown> | undefined;
  const volume24h = Number(volume?.['24h']);
  const fees24h = Number(fees?.['24h']);
  const isBlacklisted = p.is_blacklisted;

  if (
    typeof address !== 'string' ||
    typeof name !== 'string' ||
    typeof createdAt !== 'number' ||
    !tokenX ||
    !tokenY ||
    typeof binStep !== 'number' ||
    typeof baseFeePct !== 'number' ||
    Number.isNaN(tvl) ||
    Number.isNaN(currentPrice) ||
    Number.isNaN(volume24h) ||
    Number.isNaN(fees24h) ||
    typeof isBlacklisted !== 'boolean'
  ) {
    return null;
  }

  const feeApr24h = tvl > 0 ? (fees24h / tvl) * 365 * 100 : 0;

  return {
    id: address,
    poolAddress: address,
    name,
    tokenX,
    tokenY,
    binStep,
    baseFeeBps: baseFeePct * 100,
    isActive: !isBlacklisted,
    stats: {
      poolId: address,
      snapshotAt: new Date().toISOString(),
      tvlUsd: tvl,
      volume24hUsd: volume24h,
      fees24hUsd: fees24h,
      feeApr24h,
      currentPrice,
    },
  };
}

async function fetchPoolsRaw(fetchImpl: typeof fetch): Promise<unknown[]> {
  const params = new URLSearchParams({
    sort_by: 'tvl:desc',
    filter_by: `is_blacklisted=false && tvl>=${MIN_TVL_USD} && volume_24h>=${MIN_VOLUME_24H_USD}`,
    page: '1',
    page_size: String(PAGE_SIZE),
  });

  let response: Response;
  try {
    response = await fetchImpl(`${METEORA_BASE_URL}/pools?${params}`, { signal: AbortSignal.timeout(8000) });
  } catch (err) {
    throw new MeteoraUnavailableError('Failed to reach Meteora pools endpoint', { cause: err });
  }
  if (!response.ok) {
    throw new MeteoraUnavailableError(`Meteora pools endpoint returned status ${response.status}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (err) {
    throw new MeteoraUnavailableError('Meteora pools response was not valid JSON', { cause: err });
  }

  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data)) {
    throw new MeteoraUnavailableError('Meteora pools response missing expected data field');
  }
  return data;
}

interface DayPoint<T> {
  day: string;
  value: T;
}

async function fetchOhlcv(fetchImpl: typeof fetch, address: string, days: number, now: () => number): Promise<DayPoint<number>[]> {
  const endTime = Math.floor(now() / 1000);
  const startTime = endTime - days * 24 * 60 * 60;
  let response: Response;
  try {
    response = await fetchImpl(`${METEORA_BASE_URL}/pools/${address}/ohlcv?resolution=1d&start_time=${startTime}&end_time=${endTime}`, {
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new MeteoraUnavailableError('Failed to reach Meteora OHLCV endpoint', { cause: err });
  }
  if (!response.ok) {
    throw new MeteoraUnavailableError(`Meteora OHLCV endpoint returned status ${response.status}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (err) {
    throw new MeteoraUnavailableError('Meteora OHLCV response was not valid JSON', { cause: err });
  }

  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data)) {
    throw new MeteoraUnavailableError('Meteora OHLCV response missing expected data field');
  }

  const points: DayPoint<number>[] = [];
  for (const raw of data) {
    const item = raw as Record<string, unknown>;
    const timestampStr = item.timestamp_str;
    const close = Number(item.close);
    if (typeof timestampStr !== 'string' || Number.isNaN(close)) continue;
    points.push({ day: timestampStr.slice(0, 10), value: close });
  }
  return points;
}

interface VolumeFeesDay {
  volume: number;
  fees: number;
}

async function fetchVolumeHistory(fetchImpl: typeof fetch, address: string, days: number, now: () => number): Promise<DayPoint<VolumeFeesDay>[]> {
  const endTime = Math.floor(now() / 1000);
  const startTime = endTime - days * 24 * 60 * 60;
  let response: Response;
  try {
    response = await fetchImpl(`${METEORA_BASE_URL}/pools/${address}/volume/history?resolution=1d&start_time=${startTime}&end_time=${endTime}`, {
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new MeteoraUnavailableError('Failed to reach Meteora volume-history endpoint', { cause: err });
  }
  if (!response.ok) {
    throw new MeteoraUnavailableError(`Meteora volume-history endpoint returned status ${response.status}`);
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch (err) {
    throw new MeteoraUnavailableError('Meteora volume-history response was not valid JSON', { cause: err });
  }

  const data = (payload as { data?: unknown })?.data;
  if (!Array.isArray(data)) {
    throw new MeteoraUnavailableError('Meteora volume-history response missing expected data field');
  }

  const points: DayPoint<VolumeFeesDay>[] = [];
  for (const raw of data) {
    const item = raw as Record<string, unknown>;
    const timestampStr = item.timestamp_str;
    const volume = Number(item.volume);
    const fees = Number(item.fees);
    if (typeof timestampStr !== 'string' || Number.isNaN(volume) || Number.isNaN(fees)) continue;
    points.push({ day: timestampStr.slice(0, 10), value: { volume, fees } });
  }
  return points;
}

class TvlTimeoutError extends Error {}

/** Returns null when the TVL table couldn't be read (error, unreachable, or too slow). */
async function fetchTvlRows(
  supabaseAdmin: SupabaseClient,
  address: string,
  days: number,
  now: () => number,
  timeoutMs: number,
): Promise<DayPoint<number>[] | null> {
  const since = new Date(now() - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    // An unreachable database (paused project, DNS failure) otherwise holds the request open for
    // the OS-level connect timeout — ~7s on Windows — before failing anyway.
    const query = supabaseAdmin.from('pool_tvl_daily').select('day, tvl_usd').eq('pool_address', address).gte('day', since);
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TvlTimeoutError(`pool_tvl_daily query exceeded ${timeoutMs}ms`)), timeoutMs);
    });
    const { data, error } = await Promise.race([query, timeout]);
    if (error || !data) return null;

    const points: DayPoint<number>[] = [];
    for (const row of data as Record<string, unknown>[]) {
      const day = row.day;
      const tvlUsd = Number(row.tvl_usd);
      if (typeof day !== 'string' || Number.isNaN(tvlUsd)) continue;
      points.push({ day: day.slice(0, 10), value: tvlUsd });
    }
    return points;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function createMeteoraService(deps: MeteoraServiceDeps = {}) {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const now = deps.now ?? Date.now;
  const cacheTtlMs = deps.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;
  const historyCacheTtlMs = deps.historyCacheTtlMs ?? DEFAULT_HISTORY_CACHE_TTL_MS;
  const tvlTimeoutMs = deps.tvlTimeoutMs ?? DEFAULT_TVL_TIMEOUT_MS;
  const tvlBackoffMs = deps.tvlBackoffMs ?? DEFAULT_TVL_BACKOFF_MS;
  const logger = deps.logger ?? console;
  const supabaseAdmin =
    deps.supabaseAdmin ??
    (process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY
      ? createSupabaseAdmin(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY)
      : null);

  let poolsCache: { expiresAt: number; data: PoolWithStats[] } | null = null;
  const historyCache = new Map<string, { expiresAt: number; data: PoolSnapshot[] }>();
  // In-flight de-duplication: a pool page fires /pools/:id, /history and /news at once; on a cold
  // cache they would otherwise each trigger their own identical upstream fetch.
  let poolsInFlight: Promise<PoolWithStats[]> | null = null;
  const historyInFlight = new Map<string, Promise<PoolSnapshot[]>>();
  let tvlUnavailableUntil = 0;

  async function loadTvl(address: string, days: number): Promise<DayPoint<number>[] | null> {
    if (!supabaseAdmin) return [];
    if (now() < tvlUnavailableUntil) return null;
    const rows = await fetchTvlRows(supabaseAdmin, address, days, now, tvlTimeoutMs);
    if (rows === null) {
      tvlUnavailableUntil = now() + tvlBackoffMs;
      logger.warn(`[meteora] pool_tvl_daily unavailable; serving history without TVL for ${Math.round(tvlBackoffMs / 1000)}s`);
    }
    return rows;
  }

  function getPools(): Promise<PoolWithStats[]> {
    if (poolsCache && poolsCache.expiresAt > now()) {
      return Promise.resolve(poolsCache.data);
    }
    poolsInFlight ??= fetchPools().finally(() => {
      poolsInFlight = null;
    });
    return poolsInFlight;
  }

  async function fetchPools(): Promise<PoolWithStats[]> {
    const raw = await fetchPoolsRaw(fetchImpl);
    const pools = raw
      .map(parsePoolWithStats)
      .filter((p): p is PoolWithStats => p !== null)
      .sort((a, b) => b.stats.tvlUsd - a.stats.tvlUsd)
      .slice(0, CURATED_POOL_COUNT);

    poolsCache = { expiresAt: now() + cacheTtlMs, data: pools };
    return pools;
  }

  const poolCache = new Map<string, { expiresAt: number; data: PoolWithStats | null }>();
  const poolInFlight = new Map<string, Promise<PoolWithStats | null>>();
  const searchCache = new Map<string, { expiresAt: number; data: PoolWithStats[] }>();

  async function fetchPoolUpstream(address: string): Promise<PoolWithStats | null> {
    let response: Response;
    try {
      response = await fetchImpl(`${METEORA_BASE_URL}/pools/${encodeURIComponent(address)}`, { signal: AbortSignal.timeout(8000) });
    } catch (err) {
      throw new MeteoraUnavailableError('Failed to reach Meteora pool endpoint', { cause: err });
    }
    if (response.status === 404 || response.status === 400) return null;
    if (!response.ok) throw new MeteoraUnavailableError(`Meteora pool endpoint returned status ${response.status}`);
    let payload: unknown;
    try { payload = await response.json(); } catch (err) { throw new MeteoraUnavailableError('Meteora pool endpoint returned invalid JSON', { cause: err }); }
    const pool = parsePoolWithStats(payload);
    // Blacklisted pools stay unreachable, exactly as in the curated list.
    return pool && pool.isActive && pool.poolAddress === address ? pool : null;
  }

  /** Curated pools first; any other valid address is looked up on Meteora (for search results). */
  async function getPoolByAddress(address: string): Promise<PoolWithStats | null> {
    const pools = await getPools();
    const curated = pools.find((p) => p.poolAddress === address);
    if (curated) return curated;
    if (!isPoolAddress(address)) return null;
    const cached = poolCache.get(address);
    if (cached && cached.expiresAt > now()) return cached.data;
    let inFlight = poolInFlight.get(address);
    if (!inFlight) {
      inFlight = fetchPoolUpstream(address)
        .then((data) => { setBounded(poolCache, address, { expiresAt: now() + cacheTtlMs, data }); return data; })
        .finally(() => poolInFlight.delete(address));
      poolInFlight.set(address, inFlight);
    }
    return inFlight;
  }

  /** Meteora's own text search (symbol, name or address), non-blacklisted pools with some TVL. */
  async function searchPools(query: string): Promise<PoolWithStats[]> {
    const key = query.trim().toLowerCase();
    const cached = searchCache.get(key);
    if (cached && cached.expiresAt > now()) return cached.data;
    const params = new URLSearchParams({
      query: query.trim(),
      sort_by: 'tvl:desc',
      filter_by: `is_blacklisted=false && tvl>=${SEARCH_MIN_TVL_USD}`,
      page: '1',
      page_size: String(SEARCH_PAGE_SIZE),
    });
    let response: Response;
    try {
      response = await fetchImpl(`${METEORA_BASE_URL}/pools?${params}`, { signal: AbortSignal.timeout(8000) });
    } catch (err) {
      throw new MeteoraUnavailableError('Failed to reach Meteora search', { cause: err });
    }
    if (!response.ok) throw new MeteoraUnavailableError(`Meteora search returned status ${response.status}`);
    let payload: unknown;
    try { payload = await response.json(); } catch (err) { throw new MeteoraUnavailableError('Meteora search returned invalid JSON', { cause: err }); }
    const data = (payload as { data?: unknown })?.data;
    if (!Array.isArray(data)) throw new MeteoraUnavailableError('Meteora search returned an unexpected shape');
    const pools = data.map(parsePoolWithStats).filter((p): p is PoolWithStats => p !== null && p.isActive);
    setBounded(searchCache, key, { expiresAt: now() + cacheTtlMs, data: pools });
    return pools;
  }

  function getPoolHistory(address: string, days: number): Promise<PoolSnapshot[]> {
    const cacheKey = `${address}:${days}`;
    const cached = historyCache.get(cacheKey);
    if (cached && cached.expiresAt > now()) {
      return Promise.resolve(cached.data);
    }
    let inFlight = historyInFlight.get(cacheKey);
    if (!inFlight) {
      inFlight = fetchHistory(address, days, cacheKey).finally(() => historyInFlight.delete(cacheKey));
      historyInFlight.set(cacheKey, inFlight);
    }
    return inFlight;
  }

  async function fetchHistory(address: string, days: number, cacheKey: string): Promise<PoolSnapshot[]> {
    const [ohlcv, volumeHistory, tvlResult] = await Promise.all([
      fetchOhlcv(fetchImpl, address, days, now),
      fetchVolumeHistory(fetchImpl, address, days, now),
      loadTvl(address, days),
    ]);
    const tvlRows = tvlResult ?? [];

    const priceByDay = new Map(ohlcv.map((p) => [p.day, p.value]));
    const volumeByDay = new Map(volumeHistory.map((p) => [p.day, p.value]));
    const tvlByDay = new Map(tvlRows.map((p) => [p.day, p.value]));

    // Meteora's volume/history bucket for the current UTC day is always zero
    // (it only finalizes at day close) even though /ohlcv already has today's
    // price and our TVL worker already wrote today's row — so "today" would
    // otherwise pass the 3-source check with a fabricated $0 volume/fees.
    // Exclude it; it becomes a real day once tomorrow's fetch runs.
    const todayUtc = new Date(now()).toISOString().slice(0, 10);
    const coveredDays = [...priceByDay.keys()]
      .filter((day) => day < todayUtc && volumeByDay.has(day) && tvlByDay.has(day))
      .sort();

    const snapshots: PoolSnapshot[] = coveredDays.map((day) => {
      const currentPrice = priceByDay.get(day)!;
      const { volume, fees } = volumeByDay.get(day)!;
      const tvlUsd = tvlByDay.get(day)!;
      const feeApr24h = tvlUsd > 0 ? (fees / tvlUsd) * 365 * 100 : 0;

      return {
        poolId: address,
        snapshotAt: `${day}T00:00:00.000Z`,
        tvlUsd,
        volume24hUsd: volume,
        fees24hUsd: fees,
        feeApr24h,
        currentPrice,
      };
    });

    // Don't cache a result degraded by a TVL outage — once the database is back, the next request
    // (after the back-off) should see real history rather than 5 more minutes of "no history".
    if (tvlResult !== null) historyCache.set(cacheKey, { expiresAt: now() + historyCacheTtlMs, data: snapshots });
    return snapshots;
  }

  const pricesCache = new Map<string, { expiresAt: number; data: PricePoint[] }>();
  const pricesInFlight = new Map<string, Promise<PricePoint[]>>();

  /**
   * Daily closing prices straight from Meteora's OHLCV endpoint. Unlike getPoolHistory this needs
   * no TVL rows from our database, so the Range Planner (volatility, backtests) works even when
   * the snapshot table is empty or the database is unreachable.
   */
  function getPoolPrices(address: string, days: number): Promise<PricePoint[]> {
    const cacheKey = `${address}:${days}`;
    const cached = pricesCache.get(cacheKey);
    if (cached && cached.expiresAt > now()) return Promise.resolve(cached.data);
    let inFlight = pricesInFlight.get(cacheKey);
    if (!inFlight) {
      inFlight = fetchOhlcv(fetchImpl, address, days, now)
        .then((points) => {
          const data = points
            .filter((pt) => pt.value > 0)
            .sort((a, b) => a.day.localeCompare(b.day))
            .map((pt) => ({ date: pt.day, close: pt.value }));
          pricesCache.set(cacheKey, { expiresAt: now() + historyCacheTtlMs, data });
          return data;
        })
        .finally(() => pricesInFlight.delete(cacheKey));
      pricesInFlight.set(cacheKey, inFlight);
    }
    return inFlight;
  }

  return { getPools, getPoolByAddress, searchPools, getPoolHistory, getPoolPrices };
}
