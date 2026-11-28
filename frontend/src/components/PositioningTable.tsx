import { useMemo } from 'react';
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
        <span className="text-accent">{formatPercent(buy * 100, { digits: 1 })}</span>
        <span className="text-danger">{formatPercent(sell * 100, { digits: 1 })}</span>
      </div>
      <div className="mt-1 flex h-1.5 overflow-hidden rounded-full bg-danger/50" aria-hidden="true">
        <div className="h-full bg-accent" style={{ width: `${longPct}%` }} />
      </div>
    </div>
  );
}

const DEFAULT_SORT = { key: 'buyRatio', dir: 'desc' } as const;
const pairKey = (pair: PairPositioning) => pair.symbol;

export function PositioningTable({ pairs, topLongSymbols, topShortSymbols }: PositioningTableProps) {
  // Sets for O(1) per-row lookups; memoized columns keep DataTable's sort memo effective across
  // search keystrokes (a fresh columns array would force a re-sort every render).
  const longs = useMemo(() => new Set(topLongSymbols), [topLongSymbols]);
  const shorts = useMemo(() => new Set(topShortSymbols), [topShortSymbols]);

  const columns = useMemo<Column<PairPositioning>[]>(() => [
    {
      key: 'symbol',
      header: 'Pair',
      width: '1.6fr',
      render: (pair) => (
        <div className="flex flex-wrap items-center gap-2 font-semibold text-fg">
          {pair.symbol}
          {longs.has(pair.symbol) ? <Badge variant="accent">Long-leaning</Badge> : null}
          {shorts.has(pair.symbol) ? <Badge variant="critical">Short-leaning</Badge> : null}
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
  ], [longs, shorts]);

  const rowAccent = useMemo(
    () => (pair: PairPositioning) => (longs.has(pair.symbol) ? 'var(--green)' : shorts.has(pair.symbol) ? 'var(--red)' : undefined),
    [longs, shorts],
  );

  return (
    <DataTable
      label="Futures market positioning"
      columns={columns}
      rows={pairs}
      rowKey={pairKey}
      defaultSort={DEFAULT_SORT}
      empty="No pairs match your search."
      rowAccent={rowAccent}
      minWidth={640}
    />
  );
}
