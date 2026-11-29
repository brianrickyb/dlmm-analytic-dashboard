import { calculateRangeIL } from './il';

/**
 * Range Planner math — pure, deterministic, and based only on daily closing prices.
 *
 * Everything here is a historical estimate, not a forecast: daily closes miss intraday wicks, so
 * "stayed in range" is an upper bound for a real position whose range is touched intraday.
 */

export interface PricePoint {
  date: string;
  close: number;
}

export type Preset = 'narrow' | 'recommended' | 'wide';

/** Multiples of the expected 7-day move (1σ) used by each preset. */
export const PRESET_SIGMAS: Record<Preset, number> = { narrow: 1, recommended: 1.5, wide: 2.5 };

/** Standard deviation of daily log returns over the last `window` closes. */
export function dailyVolatility(prices: PricePoint[], window = 30): number {
  const closes = prices.slice(-(window + 1)).map((p) => p.close);
  const returns: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) returns.push(Math.log(closes[i] / closes[i - 1]));
  }
  if (returns.length < 2) return 0;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, r) => a + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance);
}

/** One-sigma expected move over `days`, as a fraction of price (σ_daily · √days). */
export function expectedMove(dailyVol: number, days = 7): number {
  return dailyVol * Math.sqrt(days);
}

/** A range of ±(sigmas · expected 7-day move) around the current price, in log space. */
export function presetRange(currentPrice: number, dailyVol: number, preset: Preset): { lower: number; upper: number } {
  const move = expectedMove(dailyVol) * PRESET_SIGMAS[preset];
  // Floor so a near-zero-volatility pair (stable/stable) still gets a usable band.
  const m = Math.max(move, 0.005);
  return { lower: currentPrice * Math.exp(-m), upper: currentPrice * Math.exp(m) };
}

/**
 * Share of historical `horizon`-day windows in which price never closed outside a band with the
 * same *relative* width as [lower, upper] around the window's starting price.
 * Returns null when there isn't enough history to judge.
 */
export function stayInRangeProbability(prices: PricePoint[], currentPrice: number, lower: number, upper: number, horizon = 7): number | null {
  const closes = prices.map((p) => p.close).filter((c) => c > 0);
  if (closes.length < horizon + 5 || currentPrice <= 0) return null;
  const down = lower / currentPrice;
  const up = upper / currentPrice;
  let windows = 0;
  let stayed = 0;
  for (let start = 0; start + horizon < closes.length; start++) {
    const base = closes[start];
    let ok = true;
    for (let k = 1; k <= horizon; k++) {
      const r = closes[start + k] / base;
      if (r < down || r > up) {
        ok = false;
        break;
      }
    }
    windows++;
    if (ok) stayed++;
  }
  return windows === 0 ? null : stayed / windows;
}

/** How many of the last `days` daily closes fall inside the absolute range [lower, upper]. */
export function closesInRange(prices: PricePoint[], lower: number, upper: number, days = 30): { inRange: number; total: number } {
  const recent = prices.slice(-days);
  return { inRange: recent.filter((p) => p.close >= lower && p.close <= upper).length, total: recent.length };
}

/** IL (as a negative percent) if price moves by `movePct` from today, for a range entered today. */
export function ilAtMove(currentPrice: number, lower: number, upper: number, movePct: number): number {
  return calculateRangeIL({ entryPrice: currentPrice, currentPrice: currentPrice * (1 + movePct / 100), lowerPrice: lower, upperPrice: upper })
    .impermanentLossPct;
}

/**
 * Rough fee estimate: the pool's last-24h fees × your share of TVL. This is the pool-average share;
 * a concentrated range that stays active can earn more, an out-of-range one earns nothing.
 */
export function estimateDailyFees(depositUsd: number, tvlUsd: number, fees24hUsd: number): number {
  if (depositUsd <= 0 || tvlUsd <= 0 || fees24hUsd <= 0) return 0;
  return fees24hUsd * (depositUsd / (tvlUsd + depositUsd));
}

/** Histogram of daily closes: how many days price closed in each of `buckets` equal price bins. */
export function priceHistogram(prices: PricePoint[], min: number, max: number, buckets = 28): number[] {
  const counts = new Array<number>(buckets).fill(0);
  if (max <= min) return counts;
  for (const p of prices) {
    if (p.close < min || p.close > max) continue;
    const i = Math.min(buckets - 1, Math.floor(((p.close - min) / (max - min)) * buckets));
    counts[i]++;
  }
  return counts;
}
