import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { HistoryChart } from '../components/HistoryChart';
import { IlCalculator } from '../components/IlCalculator';
import { RangePlanner } from '../components/RangePlanner';
import { Tooltip } from '../components/Tooltip';
import { AddLiquidityForm } from '../components/AddLiquidityForm';
import { RelatedNews } from '../components/RelatedNews';
import { fetchPool, fetchPoolHistory, fetchPoolNews, PoolNotFoundError } from '../lib/api/pools';
import { formatPercent, formatPrice, formatTurnover, formatUsd, formatUsdCompact } from '../lib/format';
import { useAsync } from '../lib/useAsync';
import { StatTile } from '../components/ui/Stat';
import { Card } from '../components/ui/Card';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Skeleton, SkeletonTiles } from '../components/ui/Skeleton';
import { EmptyState, ErrorState } from '../components/ui/StateViews';
import { ButtonLink, buttonClasses } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Address } from '../components/web3/Address';
import { PairLogo } from '../components/web3/TokenLogo';
import { DevnetGuard } from '../components/web3/Network';
import { DATA_CLUSTER } from '../lib/solana/cluster';
import { BRAND } from '../lib/brand';

type ChartKey = 'tvlUsd' | 'volume24hUsd' | 'feeApr24h';

const CHARTS: Record<ChartKey, { label: string; color: string; formatter?: (v: number) => string }> = {
  tvlUsd: { label: 'TVL', color: 'var(--series-blue)' },
  volume24hUsd: { label: 'Volume 24h', color: 'var(--series-violet)' },
  feeApr24h: { label: 'Fee APR', color: 'var(--green)', formatter: (v) => formatPercent(v) },
};

function BackLink() {
  return (
    <Link to="/pools" className="inline-flex items-center gap-1.5 text-xs font-medium text-muted transition-colors hover:text-accent">
      <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
      All pools
    </Link>
  );
}

export function PoolDetailPage() {
  const { poolId = '' } = useParams<{ poolId: string }>();
  const [chart, setChart] = useState<ChartKey>('tvlUsd');

  const main = useAsync((signal) => Promise.all([fetchPool(poolId, signal), fetchPoolHistory(poolId, 90, signal)]), [poolId], {
    fallbackError: 'Failed to load pool.',
    cacheKey: `pool:${poolId}`,
  });
  const news = useAsync((signal) => fetchPoolNews(poolId, signal), [poolId], {
    fallbackError: 'Failed to load related news.',
    cacheKey: `pool-news:${poolId}`,
  });

  if (main.status === 'loading') {
    return (
      <div className="space-y-6" role="status" aria-label="Loading pool">
        <Skeleton className="h-4 w-20" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-16 rounded-full" />
          <Skeleton className="h-8 w-48" />
        </div>
        <SkeletonTiles count={4} />
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    );
  }

  if (main.status === 'error') {
    const notFound = main.rawError instanceof PoolNotFoundError;
    return (
      <div className="page-enter space-y-4">
        <BackLink />
        {notFound ? (
          <>
            <h1 className="sr-only">Pool not found</h1>
            <EmptyState
              title="Pool not found"
              description={`This pool isn't in ${BRAND.name}'s tracked set — it may be outside the top 50 by TVL, or the address is wrong.`}
              action={
                <Link to="/pools" className={buttonClasses({ variant: 'primary' })}>
                  Browse pools
                </Link>
              }
            />
          </>
        ) : (
          <ErrorState title="Couldn't load this pool" message={main.error} onRetry={main.retry} />
        )}
      </div>
    );
  }

  const [pool, series] = main.data!;
  const stats = pool.stats;
  const active = CHARTS[chart];

  return (
    <div className="page-enter space-y-6">
      <div className="space-y-4">
        <BackLink />
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <PairLogo tokenX={pool.tokenX} tokenY={pool.tokenY} size={40} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold tracking-tight text-fg">{pool.name}</h1>
                <Badge variant={pool.isActive ? 'good' : 'neutral'} dot>
                  {pool.isActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span>
                  <Tooltip termKey="binStep">Bin step</Tooltip> <span className="tabular text-fg">{pool.binStep}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Base fee <span className="tabular text-fg">{formatPercent(pool.baseFeeBps / 100)}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Price <span className="tabular text-fg">{formatPrice(stats.currentPrice)}</span> {pool.tokenY.symbol} per {pool.tokenX.symbol}
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Address address={pool.poolAddress} label="Pool" cluster={DATA_CLUSTER} />
            <ButtonLink href={`https://app.meteora.ag/dlmm/${encodeURIComponent(pool.poolAddress)}`} external variant="outline" size="sm">
              Open in Meteora
            </ButtonLink>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={<Tooltip termKey="tvl">TVL</Tooltip>} value={formatUsdCompact(stats.tvlUsd)} variant="hero" />
        <StatTile label="Volume 24h" value={formatUsdCompact(stats.volume24hUsd)} hint={stats.tvlUsd > 0 ? `${formatTurnover(stats.volume24hUsd, stats.tvlUsd)} TVL` : undefined} />
        <StatTile label="Fees 24h" value={formatUsd(stats.fees24hUsd)} />
        <StatTile label={<Tooltip termKey="feeApr">Fee APR (est.)</Tooltip>} value={formatPercent(stats.feeApr24h)} accent="var(--green)" hint="annualized from 24h" />
      </div>

      <RangePlanner pool={pool} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-6">
          {series.length === 0 ? (
            <EmptyState
              compact
              title="Not enough history yet"
              description="Trend charts and the IL calculator need a few daily snapshots — check back after the snapshot job has run."
            />
          ) : (
            <>
              <Card padding="none">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <h2 className="text-sm font-semibold text-fg">
                    History <span className="font-normal text-muted">· {series.length} days</span>
                  </h2>
                  <SegmentedControl
                    label="Chart metric"
                    size="sm"
                    value={chart}
                    onChange={setChart}
                    options={(Object.keys(CHARTS) as ChartKey[]).map((k) => ({ value: k, label: CHARTS[k].label }))}
                  />
                </div>
                <div className="p-2 sm:p-3">
                  <HistoryChart data={series} dataKey={chart} label={active.label} color={active.color} valueFormatter={active.formatter} bare height={260} />
                </div>
              </Card>

              <IlCalculator series={series} />
            </>
          )}
        </div>

        <aside className="min-w-0 space-y-6" aria-label="Pool sidebar">
          <RelatedNews status={news.status} tokens={news.data ?? []} errorMessage={news.error} onRetry={news.retry} />
        </aside>
      </div>

      <section aria-labelledby="add-liquidity-heading" className="space-y-3">
        <h2 id="add-liquidity-heading" className="sr-only">
          Add liquidity
        </h2>
        <DevnetGuard title="Practice mode">
          <AddLiquidityForm />
        </DevnetGuard>
      </section>
    </div>
  );
}
