import { useMemo, useState } from 'react';
import type { PoolSnapshot, Strategy } from '../types/pool';
import { calculateNetYield } from '../lib/yield';
import { formatPercent, formatPrice, formatUsd } from '../lib/format';
import { Tooltip } from './Tooltip';
import { Card, CardHeader } from './ui/Card';
import { Field, Input, Select } from './ui/Input';
import { StatRow } from './ui/Stat';

const STRATEGY_DEFAULT_WIDTH_PCT: Record<Strategy, number> = {
  Spot: 10,
  Curve: 25,
  BidAsk: 40,
};

const ENTRY_OPTIONS = [7, 14, 30, 60, 90];

export function IlCalculator({ series }: { series: PoolSnapshot[] }) {
  const [depositUsd, setDepositUsd] = useState(10_000);
  const [strategy, setStrategy] = useState<Strategy>('Spot');
  const [widthPct, setWidthPct] = useState(STRATEGY_DEFAULT_WIDTH_PCT.Spot);
  const [daysAgo, setDaysAgo] = useState(30);

  const entryDate = useMemo(() => {
    const idx = Math.max(0, series.length - 1 - daysAgo);
    return series[idx]?.snapshotAt ?? series[0].snapshotAt;
  }, [series, daysAgo]);

  const entrySnapshot = series.find((s) => s.snapshotAt === entryDate) ?? series[0];
  const lowerPrice = entrySnapshot.currentPrice * (1 - widthPct / 100);
  const upperPrice = entrySnapshot.currentPrice * (1 + widthPct / 100);

  const result = useMemo(
    () => calculateNetYield({ depositUsd, entryDate, lowerPrice, upperPrice, series }),
    [depositUsd, entryDate, lowerPrice, upperPrice, series],
  );

  function handleStrategyChange(next: Strategy) {
    setStrategy(next);
    setWidthPct(STRATEGY_DEFAULT_WIDTH_PCT[next]);
  }

  return (
    <Card padding="lg">
      <CardHeader
        title="Impermanent loss & net yield"
        subtitle="Hypothetical: replays this pool's real history as if you had deposited on the chosen day."
      />

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label="Deposit">
          {({ id }) => (
            <Input id={id} type="number" min={0} inputMode="decimal" mono suffix="USD" value={depositUsd} onChange={(e) => setDepositUsd(Number(e.target.value) || 0)} />
          )}
        </Field>
        <Field label={<Tooltip termKey="strategy">Strategy</Tooltip>}>
          {({ id }) => (
            <Select id={id} value={strategy} onChange={(e) => handleStrategyChange(e.target.value as Strategy)}>
              <option value="Spot">Spot</option>
              <option value="Curve">Curve</option>
              <option value="BidAsk">Bid-Ask</option>
            </Select>
          )}
        </Field>
        <Field label="Range width">
          {({ id }) => (
            <Input id={id} type="number" min={1} max={200} inputMode="decimal" mono suffix="± %" value={widthPct} onChange={(e) => setWidthPct(Number(e.target.value) || 1)} />
          )}
        </Field>
        <Field label="Entered">
          {({ id }) => (
            <Select id={id} value={daysAgo} onChange={(e) => setDaysAgo(Number(e.target.value))}>
              {ENTRY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d} days ago
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <p className="mt-3 text-xs text-muted">
        Entry price <span className="tabular text-fg">{formatPrice(entrySnapshot.currentPrice)}</span> · range{' '}
        <span className="tabular text-fg">
          {formatPrice(lowerPrice)} – {formatPrice(upperPrice)}
        </span>
        . Strategy only sets the default range width here — it does not yet change how liquidity is weighted inside the range.
      </p>

      <div className="mt-4 grid grid-cols-2 gap-4 rounded-md border border-line bg-surface p-4 sm:grid-cols-4">
        <StatRow label="Days in range" value={`${result.daysInRange} / ${result.daysHeld}`} />
        <StatRow label="Fees earned" value={formatUsd(result.feesEarnedUsd)} accent="var(--green)" />
        <StatRow
          label={<Tooltip termKey="impermanentLoss">Impermanent loss</Tooltip>}
          value={`${formatUsd(result.impermanentLossUsd)} (${formatPercent(result.impermanentLossPct)})`}
          accent="var(--red)"
        />
        <StatRow
          label={<Tooltip termKey="netYield">Net yield</Tooltip>}
          value={`${formatUsd(result.netYieldUsd)} (${formatPercent(result.netYieldPct, { signed: true })})`}
          accent={result.netYieldUsd >= 0 ? 'var(--green)' : 'var(--red)'}
        />
      </div>
    </Card>
  );
}
