import { useEffect, useMemo, useState } from 'react';
import type { PoolWithStats } from '../types/pool';
import { fetchPoolPrices } from '../lib/api/pools';
import { useAsync } from '../lib/useAsync';
import { formatPercent, formatPrice, formatUsd } from '../lib/format';
import {
  closesInRange,
  dailyVolatility,
  estimateDailyFees,
  expectedMove,
  ilAtMove,
  presetRange,
  priceHistogram,
  stayInRangeProbability,
  type Preset,
} from '../lib/rangePlanner';
import { Card } from './ui/Card';
import { useSettings } from '../lib/settings';
import { Badge } from './ui/Badge';
import { SegmentedControl } from './ui/SegmentedControl';
import { Field, Input } from './ui/Input';
import { Skeleton } from './ui/Skeleton';
import { ErrorState } from './ui/StateViews';
import { CheckIcon, InfoIcon } from './ui/icons';
import { cn } from './ui/cn';

const PRESETS: { value: Preset; label: string }[] = [
  { value: 'narrow', label: 'Narrow' },
  { value: 'recommended', label: 'Recommended ★' },
  { value: 'wide', label: 'Wide' },
];
const BUCKETS = 28;

/**
 * Volatility-aware range planning from real daily closes. Every output is a historical estimate
 * and is labelled as such — the chart shows where price actually traded, not bin liquidity.
 */
export function RangePlanner({ pool }: { pool: PoolWithStats }) {
  const prices = useAsync((signal) => fetchPoolPrices(pool.poolAddress, 90, signal), [pool.poolAddress], {
    fallbackError: 'Failed to load price history.',
    cacheKey: `prices:${pool.poolAddress}`,
  });

  const current = pool.stats.currentPrice;
  const series = useMemo(() => prices.data ?? [], [prices.data]);
  const vol = useMemo(() => dailyVolatility(series), [series]);

  const [preset, setPreset] = useState<Preset | undefined>('recommended');
  const [range, setRange] = useState<{ lower: number; upper: number } | null>(null);
  const { settings } = useSettings();
  const [deposit, setDeposit] = useState(() => String(settings.plannerDepositUsd));

  // Initialise (and re-initialise per pool) to the Recommended range once volatility is known.
  useEffect(() => {
    if (prices.status === 'ready') {
      setRange(presetRange(current, vol, 'recommended'));
      setPreset('recommended');
    }
  }, [prices.status, current, vol, pool.poolAddress]);

  if (prices.status === 'loading' || (prices.status === 'ready' && !range)) {
    return (
      <Card padding="lg" role="status" aria-label="Loading range planner">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-4 h-56 w-full" />
        <Skeleton className="mt-3 h-16 w-full" />
      </Card>
    );
  }
  if (prices.status === 'error') {
    return <ErrorState title="Couldn't load price history for the Range Planner" message={prices.error} onRetry={prices.retry} />;
  }
  if (!range || series.length < 14 || !(current > 0)) {
    return (
      <Card padding="lg">
        <h2 className="text-base font-semibold text-fg">Range Planner</h2>
        <p className="mt-2 text-sm text-muted">This pool doesn't have enough daily price history yet to plan a range from.</p>
      </Card>
    );
  }

  const { lower, upper } = range;
  const move7 = expectedMove(vol);
  const bandLow = current * Math.exp(-move7);
  const bandHigh = current * Math.exp(move7);

  // Chart domain centred on today's price (±4 expected 7-day moves), always containing the chosen
  // range. Using the full 90-day span instead let a past crash or pump squeeze the range into a
  // sliver at one edge; closes outside the window are simply not drawn.
  const span = Math.max(4 * move7, 0.02);
  const domainMin = Math.min(current * Math.exp(-span), lower) * 0.98;
  const domainMax = Math.max(current * Math.exp(span), upper) * 1.02;
  const hiddenCloses = series.filter((p) => p.close < domainMin || p.close > domainMax).length;
  const pct = (v: number) => ((v - domainMin) / (domainMax - domainMin)) * 100;
  const counts = priceHistogram(series, domainMin, domainMax, BUCKETS);
  const peak = Math.max(1, ...counts);

  const depositUsd = Number(deposit.replace(/,/g, '')) || 0;
  const fees = estimateDailyFees(depositUsd, pool.stats.tvlUsd, pool.stats.fees24hUsd);
  const stay = stayInRangeProbability(series, current, lower, upper);
  const backtest = closesInRange(series, lower, upper, 30);
  const ilDown = ilAtMove(current, lower, upper, -20);
  const ilUp = ilAtMove(current, lower, upper, 20);
  const step = (domainMax - domainMin) / 600;
  const unit = `${pool.tokenY.symbol}/${pool.tokenX.symbol}`;

  function applyPreset(p: Preset) {
    setPreset(p);
    setRange(presetRange(current, vol, p));
  }
  function setBound(which: 'lower' | 'upper', raw: number) {
    if (!Number.isFinite(raw) || raw <= 0) return;
    setPreset(undefined);
    setRange((r) => {
      if (!r) return r;
      const next = { ...r, [which]: raw };
      return next.lower < next.upper ? next : r;
    });
  }

  return (
    <Card padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-accent">Signature analysis</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-fg">Range Planner</h2>
          <p className="mt-1 text-xs text-muted">Choose how much price movement your position can absorb.</p>
        </div>
        <Badge variant="info">Volatility-aware</Badge>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl label="Range preset" options={PRESETS} value={preset} onChange={applyPreset} />
        <p className="text-xs text-muted">
          7-day expected move <span className="tabular font-semibold text-fg">±{formatPercent(move7 * 100, { digits: 1 })}</span>
        </p>
      </div>

      {/* Chart */}
      <div className="mt-4 rounded-lg border border-line bg-card2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>
            Where price closed · last {series.length} days
            {hiddenCloses > 0 ? <span className="text-faint"> ({hiddenCloses} outside this view)</span> : null}
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block h-2 w-3 border border-dashed border-info bg-info/15" aria-hidden="true" /> Expected 7-day move
          </span>
        </div>
        <div
          className="relative mt-3 h-48 overflow-hidden border-b border-line2"
          role="img"
          aria-label={`Range ${formatPrice(lower)} to ${formatPrice(upper)} ${unit}; current price ${formatPrice(current)}`}
        >
          <div className="absolute inset-y-0 border-x border-dashed border-info/60 bg-info/10" style={{ left: `${pct(bandLow)}%`, width: `${pct(bandHigh) - pct(bandLow)}%` }} />
          <div className="absolute inset-y-0 border-x border-accent bg-accent/5" style={{ left: `${pct(lower)}%`, width: `${pct(upper) - pct(lower)}%` }} />
          <div className="absolute inset-x-0 bottom-0 top-5 flex items-end gap-[3px]">
            {counts.map((c, i) => {
              const center = domainMin + ((i + 0.5) / BUCKETS) * (domainMax - domainMin);
              const inside = center >= lower && center <= upper;
              return (
                <i
                  key={i}
                  className={cn('block min-w-0.5 flex-1 rounded-t-[2px]', inside ? 'bg-accent/60' : 'bg-line2')}
                  style={{ height: `${Math.max(c ? 6 : 2, (c / peak) * 100)}%` }}
                />
              );
            })}
          </div>
          <div className="absolute bottom-0 top-1 border-l border-dashed border-fg" style={{ left: `${pct(current)}%` }}>
            <span className="tabular absolute -translate-x-1/2 whitespace-nowrap rounded bg-fg px-1.5 py-0.5 text-[11px] font-medium text-bg">
              Now {formatPrice(current)}
            </span>
          </div>
        </div>

        {/* Range controls: sliders for drag, number fields for precision — one shared state. */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <input
            type="range"
            aria-label="Lower price"
            min={domainMin}
            max={upper - step}
            step={step}
            value={lower}
            onChange={(e) => setBound('lower', Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
          <input
            type="range"
            aria-label="Upper price"
            min={lower + step}
            max={domainMax}
            step={step}
            value={upper}
            onChange={(e) => setBound('upper', Number(e.target.value))}
            className="w-full accent-[var(--accent)]"
          />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Field label={`Lower price (${unit})`}>
            {({ id }) => <Input id={id} mono type="number" step="any" value={Number(lower.toPrecision(6))} onChange={(e) => setBound('lower', Number(e.target.value))} />}
          </Field>
          <Field label={`Upper price (${unit})`}>
            {({ id }) => <Input id={id} mono type="number" step="any" value={Number(upper.toPrecision(6))} onChange={(e) => setBound('upper', Number(e.target.value))} />}
          </Field>
        </div>
      </div>

      {/* Outputs */}
      <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-lg border border-line sm:grid-cols-4">
        <div className="border-b border-r border-line bg-accent-subtle p-3 sm:border-b-0">
          <p className="text-xs text-muted">Est. fees</p>
          <p className="tabular mt-1 text-lg font-semibold text-accent">
            {formatUsd(fees)}
            <span className="text-xs font-normal text-muted">/day</span>
          </p>
        </div>
        <div className="border-b border-line p-3 sm:border-b-0 sm:border-r">
          <p className="text-xs text-muted">Chance to stay in range · 7d</p>
          <p className="tabular mt-1 text-lg font-semibold text-fg">{stay === null ? '—' : formatPercent(stay * 100, { digits: 0 })}</p>
        </div>
        <div className="border-r border-line p-3">
          <p className="text-xs text-muted">IL if price −20%</p>
          <p className="tabular mt-1 text-lg font-semibold text-danger">{formatPercent(ilDown, { digits: 1 })}</p>
        </div>
        <div className="p-3">
          <p className="text-xs text-muted">IL if price +20%</p>
          <p className="tabular mt-1 text-lg font-semibold text-danger">{formatPercent(ilUp, { digits: 1 })}</p>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-positive-subtle p-3 text-xs">
        <CheckIcon size={15} className="mt-px shrink-0 text-positive" />
        <p className="text-fg">
          This range would have contained the daily close on{' '}
          <strong className="tabular">
            {backtest.inRange} of the last {backtest.total} days
          </strong>
          .<span className="text-muted"> Wider ranges stay active longer, but earn less per dollar deposited.</span>
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[200px_1fr] sm:items-end">
        <Field label="Deposit for estimate">
          {({ id }) => <Input id={id} mono inputMode="decimal" suffix="USD" value={deposit} onChange={(e) => setDeposit(e.target.value)} />}
        </Field>
        <p className="flex gap-1.5 text-xs leading-relaxed text-faint">
          <InfoIcon size={14} className="mt-px shrink-0" />
          Estimates use this pool's real daily closes and last-24h fees. Fees are your pool-average share (a range that stays active can earn more);
          the in-range chance is a historical backtest on daily closes, which ignores intraday moves. Not a forecast.
        </p>
      </div>
    </Card>
  );
}
