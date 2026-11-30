import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { fetchPools, searchPools } from '../lib/api/pools';
import { coinCategories, poolHasCoin } from '../lib/poolCategories';
import { useDebounced } from '../lib/useDebounced';
import { formatPercent, formatTurnover, formatUsdCompact } from '../lib/format';
import { useAsync } from '../lib/useAsync';
import type { PoolWithStats } from '../types/pool';
import { PageHeader } from '../components/ui/PageHeader';
import { StatTile } from '../components/ui/Stat';
import { SearchInput } from '../components/ui/Input';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { DataTable, type Column, type SortState } from '../components/ui/DataTable';
import { Skeleton, SkeletonRows, SkeletonTiles } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PairLogo, TokenLogo } from '../components/web3/TokenLogo';
import { cn } from '../components/ui/cn';
import { SearchIcon } from '../components/ui/icons';
import { Tooltip } from '../components/Tooltip';

type SortKey = 'tvlUsd' | 'volume24hUsd' | 'feeApr24h';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'tvlUsd', label: 'TVL' },
  { value: 'volume24hUsd', label: 'Volume' },
  { value: 'feeApr24h', label: 'APR' },
];

// Fee APR bands — a quick visual read of "is this pool paying", not a recommendation.
function aprTone(apr: number): string {
  if (apr >= 50) return 'var(--green)';
  if (apr >= 10) return 'var(--text)';
  return 'var(--muted)';
}

function PoolIdentity({ pool }: { pool: PoolWithStats }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PairLogo tokenX={pool.tokenX} tokenY={pool.tokenY} size={26} />
      <div className="min-w-0">
        <div className="truncate font-semibold text-fg">{pool.name}</div>
        <div className="mt-0.5 flex items-center gap-1.5 text-2xs text-muted">
          <span className="tabular">bin {pool.binStep}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular">fee {formatPercent(pool.baseFeeBps / 100)}</span>
        </div>
      </div>
    </div>
  );
}

const columns: Column<PoolWithStats>[] = [
  { key: 'pool', header: 'Pool', width: '2.2fr', render: (p) => <PoolIdentity pool={p} /> },
  {
    key: 'tvlUsd',
    header: (
      <Tooltip termKey="tvl" interactive={false}>
        TVL
      </Tooltip>
    ),
    align: 'right',
    sortValue: (p) => p.stats.tvlUsd,
    render: (p) => <span className="tabular text-fg">{formatUsdCompact(p.stats.tvlUsd)}</span>,
  },
  {
    key: 'volume24hUsd',
    header: 'Volume 24h',
    align: 'right',
    sortValue: (p) => p.stats.volume24hUsd,
    render: (p) => <span className="tabular text-fg">{formatUsdCompact(p.stats.volume24hUsd)}</span>,
  },
  {
    key: 'turnover',
    header: 'Vol / TVL',
    align: 'right',
    width: '0.8fr',
    sortValue: (p) => (p.stats.tvlUsd > 0 ? p.stats.volume24hUsd / p.stats.tvlUsd : 0),
    render: (p) => <span className="tabular text-muted">{formatTurnover(p.stats.volume24hUsd, p.stats.tvlUsd)}</span>,
  },
  {
    key: 'feeApr24h',
    header: (
      <Tooltip termKey="feeApr" interactive={false}>
        Fee APR
      </Tooltip>
    ),
    align: 'right',
    sortValue: (p) => p.stats.feeApr24h,
    render: (p) => (
      <span className="tabular font-semibold" style={{ color: aprTone(p.stats.feeApr24h) }}>
        {formatPercent(p.stats.feeApr24h)}
      </span>
    ),
  },
];

function MobilePoolCard({ pool }: { pool: PoolWithStats }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <PoolIdentity pool={pool} />
        <span className="tabular text-sm font-semibold" style={{ color: aprTone(pool.stats.feeApr24h) }}>
          {formatPercent(pool.stats.feeApr24h)}
          <span className="ml-1 text-2xs font-normal text-muted">APR</span>
        </span>
      </div>
      <div className="flex gap-4 text-xs">
        <span className="text-muted">
          TVL <span className="tabular text-fg">{formatUsdCompact(pool.stats.tvlUsd)}</span>
        </span>
        <span className="text-muted">
          Vol 24h <span className="tabular text-fg">{formatUsdCompact(pool.stats.volume24hUsd)}</span>
        </span>
      </div>
    </div>
  );
}

// Stable row callbacks (module-level) so DataTable's rows don't get new function props each render.
const poolKey = (p: PoolWithStats) => p.id;
const poolRoute = (p: PoolWithStats) => `/pools/${p.id}`;
const poolLabel = (p: PoolWithStats) => `View ${p.name} pool details`;
const renderMobileCard = (p: PoolWithStats) => <MobilePoolCard pool={p} />;

const MIN_REMOTE_QUERY = 2;

/** Pools outside the curated list that Meteora's own search finds. Mounted only for a real query. */
function MeteoraSearchResults({ query, exclude }: { query: string; exclude: Set<string> }) {
  const result = useAsync((signal) => searchPools(query, signal), [query], { fallbackError: 'Pool search failed.' });
  const [sort, setSort] = useState<SortState>({ key: 'tvlUsd', dir: 'desc' });
  const extra = useMemo(() => (result.data ?? []).filter((p) => !exclude.has(p.poolAddress)), [result.data, exclude]);

  if (result.status === 'loading') return <SkeletonRows rows={3} />;
  if (result.status === 'error') return <ErrorState title="Couldn't search Meteora" message={result.error} onRetry={result.retry} />;
  if (extra.length === 0) return <p className="text-xs text-muted">No other pools on Meteora match “{query}”.</p>;
  return (
    <DataTable
      label={`Other Meteora pools matching ${query}`}
      columns={columns}
      rows={extra}
      rowKey={poolKey}
      rowTo={poolRoute}
      rowLabel={poolLabel}
      sort={sort}
      onSortChange={setSort}
      mobileRow={renderMobileCard}
      minWidth={680}
    />
  );
}

function CoinChip({ active, onClick, label, count, logo }: { active: boolean; onClick: () => void; label: string; count?: number; logo?: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
        active ? 'border-accent bg-accent/10 text-fg' : 'border-line text-muted hover:border-line2 hover:text-fg',
      )}
    >
      {logo}
      {label}
      {count !== undefined ? <span className="tabular text-2xs text-faint">{count}</span> : null}
    </button>
  );
}

export function PoolListPage() {
  const { status, data: pools = [], error, retry } = useAsync(fetchPools, [], { fallbackError: 'Failed to load pools.', cacheKey: 'pools' });
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortState>({ key: 'tvlUsd', dir: 'desc' });
  const [coin, setCoin] = useState<string | null>(null);

  const categories = useMemo(() => coinCategories(pools), [pools]);
  const curatedAddresses = useMemo(() => new Set(pools.map((p) => p.poolAddress)), [pools]);
  const remoteQuery = useDebounced(search.trim(), 400);

  // Deferred: the input updates immediately while re-filtering rows happens at lower priority.
  const query = useDeferredValue(search.trim().toLowerCase());
  const byCoin = useMemo(() => (coin ? pools.filter((p) => poolHasCoin(p, coin)) : pools), [pools, coin]);
  const filtered = useMemo(
    () =>
      query
        ? byCoin.filter(
            (p) =>
              p.name.toLowerCase().includes(query) ||
              p.tokenX.symbol.toLowerCase().includes(query) ||
              p.tokenY.symbol.toLowerCase().includes(query) ||
              p.poolAddress.toLowerCase() === query,
          )
        : byCoin,
    [byCoin, query],
  );
  const coinSymbol = categories.find((c) => c.mint === coin)?.symbol;

  const totals = useMemo(() => {
    const tvl = pools.reduce((s, p) => s + p.stats.tvlUsd, 0);
    const vol = pools.reduce((s, p) => s + p.stats.volume24hUsd, 0);
    const fees = pools.reduce((s, p) => s + p.stats.fees24hUsd, 0);
    return { tvl, vol, fees };
  }, [pools]);

  const sortKeyForControl = SORT_OPTIONS.find((o) => o.value === sort.key)?.value;

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" style={{ animation: 'pulse-dot 2s infinite' }} aria-hidden="true" />
            Live · Meteora DLMM
          </span>
        }
        title="Find a pool that fits your range"
        description="Compare fees with volatility, not APR alone. Every Meteora DLMM pool with at least $100k TVL and $10k daily volume, live from Meteora's public API — search reaches the rest."
      />

      {status === 'loading' ? (
        <>
          <SkeletonTiles count={4} />
          <div className="flex gap-2">
            <Skeleton className="h-9 w-72" />
            <Skeleton className="h-9 w-40" />
          </div>
          <SkeletonRows rows={8} />
        </>
      ) : status === 'error' ? (
        <ErrorState title="Couldn't load pools" message={error} onRetry={retry} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile variant="hero" label="Total TVL" value={formatUsdCompact(totals.tvl)} hint={`across ${pools.length} pools`} />
            <StatTile label="Volume 24h" value={formatUsdCompact(totals.vol)} />
            <StatTile label="Fees 24h" value={formatUsdCompact(totals.fees)} hint="paid to LPs" />
            <StatTile label="Avg. turnover" value={formatTurnover(totals.vol, totals.tvl)} hint="volume ÷ TVL" />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              label="Search pools"
              placeholder="Search by token or pair…"
              className="w-full sm:w-72"
            />
            <SegmentedControl
              label="Sort pools by"
              options={SORT_OPTIONS}
              value={sortKeyForControl}
              onChange={(key) => setSort({ key, dir: 'desc' })}
            />
            <span className="ml-auto text-xs text-muted" aria-live="polite">
              {query || coin ? `${filtered.length} of ${pools.length} pools` : `${pools.length} pools`}
            </span>
          </div>

          <div role="group" aria-label="Filter by coin" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            <CoinChip active={coin === null} onClick={() => setCoin(null)} label="All coins" />
            {categories.map((c) => (
              <CoinChip
                key={c.mint}
                active={coin === c.mint}
                onClick={() => setCoin(coin === c.mint ? null : c.mint)}
                label={c.symbol}
                count={c.poolCount}
                logo={<TokenLogo mint={c.mint} symbol={c.symbol} logoUri={c.token.logoUri} size={16} />}
              />
            ))}
          </div>

          <DataTable
            label="Meteora DLMM pools"
            columns={columns}
            rows={filtered}
            rowKey={poolKey}
            rowTo={poolRoute}
            rowLabel={poolLabel}
            sort={sort}
            onSortChange={setSort}
            mobileRow={renderMobileCard}
            minWidth={680}
            empty={
              <EmptyState
                compact
                icon={
                  <SearchIcon size={18} />
                }
                title={query ? `No pools match “${search.trim()}”${coinSymbol ? ` with ${coinSymbol}` : ''}` : 'No pools for this coin'}
                description={remoteQuery.length >= MIN_REMOTE_QUERY ? 'See other Meteora pools below.' : 'Try a token symbol like SOL or USDC.'}
                action={
                  <Button size="sm" variant="outline" onClick={() => { setSearch(''); setCoin(null); }}>
                    Clear filters
                  </Button>
                }
              />
            }
          />
          {remoteQuery.length >= MIN_REMOTE_QUERY ? (
            <section aria-labelledby="more-pools" className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="more-pools" className="text-sm font-semibold text-fg">More pools on Meteora</h2>
                <Badge variant="warning">Below the quality bar</Badge>
              </div>
              <p className="text-xs text-muted">
                These pools have less than $100k TVL or $10k daily volume. Thin liquidity means wider slippage and easier price manipulation — check the tokens before depositing.
              </p>
              <MeteoraSearchResults query={remoteQuery} exclude={curatedAddresses} />
            </section>
          ) : null}
          <p className="flex items-center gap-2 text-2xs text-muted">
            <Badge variant="neutral">Note</Badge>
            Fee APR annualizes the last 24h of fees and swings with volume — it is not a forecast.
          </p>
        </>
      )}
    </div>
  );
}
