import { useId } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { PoolSnapshot } from '../types/pool';
import { formatDate, formatUsdCompact } from '../lib/format';
import { Card } from './ui/Card';

// Recharts passes (value, index); formatDate's 2nd parameter is an options object.
const formatTick = (iso: string) => formatDate(iso);

interface HistoryChartProps {
  data: PoolSnapshot[];
  dataKey: 'tvlUsd' | 'volume24hUsd' | 'feeApr24h';
  label: string;
  /** Any CSS color — CSS variables work, so charts follow the active theme. */
  color: string;
  valueFormatter?: (v: number) => string;
  /** Render without its own card/title (when embedded in a tabbed panel). */
  bare?: boolean;
  height?: number;
}

interface TooltipProps {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
  valueFormatter: (v: number) => string;
  seriesLabel: string;
}

function ChartTooltip({ active, payload, label, valueFormatter, seriesLabel }: TooltipProps) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div className="rounded-md border border-line2 bg-card px-3 py-2 text-xs shadow-pop">
      <div className="text-muted">{formatDate(label)}</div>
      <div className="mt-0.5 flex items-baseline gap-2">
        <span className="text-muted">{seriesLabel}</span>
        <span className="tabular font-semibold text-fg">{valueFormatter(payload[0].value)}</span>
      </div>
    </div>
  );
}

export function HistoryChart({ data, dataKey, label, color, valueFormatter, bare = false, height = 200 }: HistoryChartProps) {
  // Unique per instance — two charts with the same dataKey on a page must not share a gradient id.
  const gradientId = `fill-${dataKey}-${useId().replace(/:/g, '')}`;
  const fmt = valueFormatter ?? formatUsdCompact;
  const latest = data.at(-1)?.[dataKey];

  const chart = (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} accessibilityLayer>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="0" />
        <XAxis
          dataKey="snapshotAt"
          tickFormatter={formatTick}
          tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}
          axisLine={{ stroke: 'var(--border2)' }}
          tickLine={false}
          minTickGap={40}
        />
        <YAxis
          tick={{ fill: 'var(--muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}
          axisLine={false}
          tickLine={false}
          width={60}
          tickFormatter={fmt}
        />
        <Tooltip
          cursor={{ stroke: 'var(--border2)', strokeWidth: 1 }}
          content={<ChartTooltip valueFormatter={fmt} seriesLabel={label} />}
        />
        <Area
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          dot={false}
          activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)', fill: color }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );

  if (bare) {
    return (
      <figure aria-label={`${label} history chart`}>
        {chart}
        <figcaption className="sr-only">
          {label} over the last {data.length} days{latest !== undefined ? `, latest ${fmt(latest)}` : ''}.
        </figcaption>
      </figure>
    );
  }

  return (
    <Card>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-fg">{label}</h3>
        {latest !== undefined ? <span className="tabular text-sm text-muted">{fmt(latest)}</span> : null}
      </div>
      {chart}
    </Card>
  );
}
