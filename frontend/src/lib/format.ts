const COMPACT_TIERS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'B'],
  [1e6, 'M'],
  [1e3, 'K'],
];

/** `$412.3M`, `$2.50B`, `-$5.00` — sign always precedes the currency symbol. */
export function formatUsdCompact(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  for (let i = 0; i < COMPACT_TIERS.length; i++) {
    const [threshold, suffix] = COMPACT_TIERS[i];
    if (abs >= threshold) {
      const digits = suffix === 'K' ? 1 : 2;
      const scaled = (abs / threshold).toFixed(digits);
      // 999_960 would round to "$1000.0K" — promote to the next tier up instead.
      if (Number(scaled) >= 1000 && i > 0) {
        return `${sign}$${(abs / COMPACT_TIERS[i - 1][0]).toFixed(2)}${COMPACT_TIERS[i - 1][1]}`;
      }
      return `${sign}$${scaled}${suffix}`;
    }
  }
  if (abs.toFixed(2) === '1000.00') return `${sign}$1.0K`;
  return `${sign}$${abs.toFixed(2)}`;
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

export interface PercentOptions {
  digits?: number;
  /** Prefix positive values with `+` (deltas, P&L). Zero is never signed. */
  signed?: boolean;
}

/** `formatPercent(12.345)` → `12.35%`; `{ signed: true }` → `+12.35%`. */
export function formatPercent(value: number, { digits = 2, signed = false }: PercentOptions = {}): string {
  if (!Number.isFinite(value)) return '—';
  const fixed = value.toFixed(digits);
  // toFixed can produce "-0.00" for tiny negatives; normalize so it doesn't read as a loss.
  const isZero = Number(fixed) === 0;
  const body = isZero ? (0).toFixed(digits) : fixed;
  const prefix = signed && !isZero && value > 0 ? '+' : '';
  return `${prefix}${body}%`;
}

/** Token / asset prices: more precision the smaller the number, never scientific notation for UI. */
export function formatPrice(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs < 0.0001) return value.toPrecision(3);
  if (abs < 1) return value.toFixed(6);
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Human token quantities: `1,234.56`, `0.004213`, `1.2M`. */
export function formatTokenAmount(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  if (abs >= 1e6) {
    for (const [threshold, suffix] of COMPACT_TIERS) {
      if (abs >= threshold) return `${(value / threshold).toFixed(2)}${suffix}`;
    }
  }
  if (abs >= 1) return value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (abs === 0) return '0';
  return value.toLocaleString('en-US', { maximumSignificantDigits: 4, maximumFractionDigits: 6 });
}

/**
 * Spot price formatting per market convention: FX majors quote to the 5th
 * decimal ("fractional pip"), JPY pairs to 3, and high-priced quotes (gold,
 * DXY) to 2. `quoteCurrency` picks the symbol -- most pairs here are quoted
 * in USD, USD/JPY is quoted in yen.
 */
export function formatPairPrice(value: number, quoteCurrency: 'USD' | 'JPY'): string {
  const symbol = quoteCurrency === 'JPY' ? '¥' : '$';
  const digits = quoteCurrency === 'JPY' ? 3 : value >= 100 ? 2 : 5;
  return `${symbol}${value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** `Nov 28` (or `Nov 28, 2026` with `year`), always in UTC so date-only values don't shift a day. */
export function formatDate(iso: string, { year = false }: { year?: boolean } = {}): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
}

/** Volume ÷ TVL as `0.85×` — how many times the pool's liquidity traded in the period. */
export function formatTurnover(volume: number, tvl: number): string {
  return tvl > 0 ? `${(volume / tvl).toFixed(2)}×` : '—';
}

/** `just now`, `5m ago`, `3h ago`, `2d ago`. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const diffMs = now - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** Age of something created at `iso`: `<1h old`, `5h old`, `3d old`. */
export function formatAge(iso: string, now: number = Date.now()): string {
  const hours = Math.floor((now - new Date(iso).getTime()) / 3_600_000);
  if (hours < 1) return '<1h old';
  if (hours < 24) return `${hours}h old`;
  return `${Math.floor(hours / 24)}d old`;
}

/** Semantic color token for a signed delta. */
export function deltaColor(value: number): string {
  if (!Number.isFinite(value) || value === 0) return 'var(--muted)';
  return value > 0 ? 'var(--green)' : 'var(--red)';
}
