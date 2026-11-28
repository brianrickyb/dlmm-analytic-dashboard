import type { TrendingCoin } from '../types/screener';
import { deltaColor, formatPercent, formatPrice } from '../lib/format';
import { Tooltip } from './Tooltip';
import { DataTable, type Column } from './ui/DataTable';
import { SkeletonRows } from './ui/Skeleton';
import { ErrorState } from './ui/StateViews';
import { Sparkline } from './Sparkline';

interface TrendingWatchProps {
  status: 'loading' | 'error' | 'ready';
  coins: TrendingCoin[];
  errorMessage?: string;
  onRetry: () => void;
}

const columns: Column<TrendingCoin>[] = [
  {
    key: 'symbol',
    header: 'Coin',
    width: '1.8fr',
    render: (coin) => (
      <div className="min-w-0">
        <span className="font-semibold text-fg">{coin.symbol}</span>
        <span className="ml-1.5 text-xs text-muted">
          {coin.name} ·{' '}
          {coin.marketCapRank !== null ? (
            <Tooltip termKey="marketCapRank">rank #{coin.marketCapRank}</Tooltip>
          ) : (
            'unranked'
          )}
        </span>
      </div>
    ),
  },
  {
    key: 'sparkline',
    header: '7d',
    width: '80px',
    render: (coin) => <Sparkline data={coin.sparkline} />,
  },
  {
    key: 'priceUsd',
    header: 'Price',
    align: 'right',
    sortValue: (coin) => coin.priceUsd,
    render: (coin) => <span className="tabular text-fg">${formatPrice(coin.priceUsd)}</span>,
  },
  {
    key: 'priceChangePct24h',
    header: '24h',
    align: 'right',
    sortValue: (coin) => coin.priceChangePct24h,
    render: (coin) => (
      <span className="tabular font-semibold" style={{ color: deltaColor(coin.priceChangePct24h) }}>
        {formatPercent(coin.priceChangePct24h, { signed: true })}
      </span>
    ),
  },
];

export function TrendingWatch({ status, coins, errorMessage, onRetry }: TrendingWatchProps) {
  if (status === 'loading') return <SkeletonRows rows={5} />;
  if (status === 'error') return <ErrorState title="Couldn't load trending coins" message={errorMessage} onRetry={onRetry} />;
  return <DataTable label="Trending coins" columns={columns} rows={coins} rowKey={(coin) => coin.id} empty="No trending coins match your search." />;
}
