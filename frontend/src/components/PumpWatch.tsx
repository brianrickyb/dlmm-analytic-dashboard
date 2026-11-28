import type { PumpCandidate } from '../types/screener';
import { formatAge, formatPercent, formatUsdCompact } from '../lib/format';
import { Badge } from './ui/Badge';
import { DataTable, type Column } from './ui/DataTable';
import { SkeletonRows } from './ui/Skeleton';
import { ErrorState } from './ui/StateViews';

interface PumpWatchProps {
  status: 'loading' | 'error' | 'ready';
  candidates: PumpCandidate[];
  errorMessage?: string;
  onRetry: () => void;
}

const columns: Column<PumpCandidate>[] = [
  {
    key: 'symbol',
    header: 'Pool',
    width: '1.6fr',
    render: (candidate) => (
      <div className="min-w-0">
        <div className="flex items-center gap-2 font-semibold text-fg">
          {candidate.symbol}
          {candidate.news ? <Badge variant="info">News</Badge> : null}
        </div>
        <div className="text-2xs capitalize text-muted">
          {candidate.network} · {candidate.dex}
        </div>
      </div>
    ),
  },
  {
    key: 'priceChangePct6h',
    header: '6h',
    align: 'right',
    sortValue: (candidate) => candidate.priceChangePct6h,
    render: (candidate) => <span className="tabular font-semibold text-accent">{formatPercent(candidate.priceChangePct6h, { signed: true })}</span>,
  },
  {
    key: 'volumeUsd24h',
    header: 'Volume 24h',
    align: 'right',
    sortValue: (candidate) => candidate.volumeUsd24h,
    render: (candidate) => <span className="tabular text-fg">{formatUsdCompact(candidate.volumeUsd24h)}</span>,
  },
  {
    key: 'poolCreatedAt',
    header: 'Age',
    align: 'right',
    sortValue: (candidate) => -new Date(candidate.poolCreatedAt).getTime(),
    render: (candidate) => <span className="tabular text-xs text-muted">{formatAge(candidate.poolCreatedAt)}</span>,
  },
];

export function PumpWatch({ status, candidates, errorMessage, onRetry }: PumpWatchProps) {
  if (status === 'loading') return <SkeletonRows rows={4} />;
  if (status === 'error') return <ErrorState title="Couldn't load Pump Watch" message={errorMessage} onRetry={onRetry} />;
  return (
    <DataTable
      label="Pump Watch pools"
      columns={columns}
      rows={candidates}
      rowKey={(candidate) => candidate.poolId}
      rowHref={(candidate) => candidate.poolUrl}
      rowLabel={(candidate) => `Open ${candidate.symbol} pool on GeckoTerminal`}
      empty="No pools currently match the pump criteria — check back soon."
    />
  );
}
