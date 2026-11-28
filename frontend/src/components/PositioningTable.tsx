import type { PairPositioning } from '../types/screener';
import { deltaColor, formatPercent } from '../lib/format';
import { Tooltip } from './Tooltip';
import { Badge } from './ui/Badge';
import { DataTable, type Column } from './ui/DataTable';
import { Sparkline } from './Sparkline';

interface PositioningTableProps {
  pairs: PairPositioning[];
  topLongSymbols: string[];
  topShortSymbols: string[];
}

/** Long/short split as a two-tone bar — far quicker to scan than two percentages. */
function RatioBar({ buy, sell }: { buy: number; sell: number }) {
  const total = buy + sell || 1;
  const longPct = (buy / total) * 100;
  return (
    <div className="ml-auto w-full max-w-[160px]">
      <div className="tabular flex justify-between text-2xs">
        <span className="text-accent">{(buy * 100).toFixed(1)}%</span>
        <span className="text-danger">{(sell * 100).toFixed(1)}%</span>
      </div>
      <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-danger/50" aria-hidden="true">
        <div className="h-full bg-accent" style={{ width: `${longPct}%` }} />
      </div>
    </div>
  );
}

export function PositioningTable({ pairs, topLongSymbols, topShortSymbols }: PositioningTableProps) {
  const columns: Column<PairPositioning>[] = [
    {
      key: 'symbol',
      header: 'Pair',
      width: '1.6fr',
      render: (pair) => (
        <div className="flex flex-wrap items-center gap-2 font-semibold text-fg">
          {pair.symbol}
          {topLongSymbols.includes(pair.symbol) ? <Badge variant="accent">Long-leaning</Badge> : null}
          {topShortSymbols.includes(pair.symbol) ? <Badge variant="critical">Short-leaning</Badge> : null}
        </div>
      ),
    },
    {
      key: 'sparkline',
      header: '24h',
      width: '80px',
      render: (pair) => <Sparkline data={pair.sparkline} />,
    },
    {
      key: 'buyRatio',
      header: (
        <Tooltip termKey="longShortRatio" interactive={false}>
          Long / Short
        </Tooltip>
      ),
      align: 'right',
      width: '1.2fr',
      sortValue: (pair) => pair.buyRatio,
      render: (pair) => <RatioBar buy={pair.buyRatio} sell={pair.sellRatio} />,
    },
    {
      key: 'fundingRate',
      header: (
        <Tooltip termKey="fundingRate" interactive={false}>
          Funding
        </Tooltip>
      ),
      align: 'right',
      sortValue: (pair) => pair.fundingRate,
      render: (pair) => (
        <span className="tabular" style={{ color: deltaColor(pair.fundingRate) }}>
          {formatPercent(pair.fundingRate * 100, { digits: 4, signed: true })}
        </span>
      ),
    },
    {
      key: 'price24hPct',
      header: '24h',
      align: 'right',
      sortValue: (pair) => pair.price24hPct,
      render: (pair) => (
        <span className="tabular font-semibold" style={{ color: deltaColor(pair.price24hPct) }}>
          {formatPercent(pair.price24hPct, { signed: true })}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      label="Futures market positioning"
      columns={columns}
      rows={pairs}
      rowKey={(pair) => pair.symbol}
      defaultSort={{ key: 'buyRatio', dir: 'desc' }}
      empty="No pairs match your search."
      rowAccent={(pair) => (topLongSymbols.includes(pair.symbol) ? 'var(--green)' : topShortSymbols.includes(pair.symbol) ? 'var(--red)' : undefined)}
      minWidth={640}
    />
  );
}
