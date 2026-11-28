import { EmptyState, ErrorState } from './ui/StateViews';
import { StatTile } from './ui/Stat';
import { formatDate } from '../lib/format';
import type { FredObservation, FredSummary } from '../types/market';

interface FundamentalsPanelProps {
  status: 'loading' | 'error' | 'ready';
  fundamentals: FredSummary | null;
  errorMessage?: string;
  /** The server has no FRED key: explain it instead of offering a Retry that can't help. */
  notConfigured?: boolean;
  onRetry: () => void;
}

interface IndicatorDef {
  key: keyof FredSummary;
  label: string;
  suffix: string;
  /** Short explanation of what this indicator signals for gold/FX. */
  context: string;
}

const INDICATORS: IndicatorDef[] = [
  {
    key: 'fedFundsRate',
    label: 'Fed Funds Rate',
    suffix: '%',
    context: 'Higher rates strengthen USD and pressure gold; lower rates do the opposite.',
  },
  {
    key: 'realYield10y',
    label: '10Y Real Yield',
    suffix: '%',
    context: 'Rising real yields make non-yielding gold less attractive; falling yields support it.',
  },
  {
    key: 'cpi',
    label: 'CPI Index',
    suffix: '',
    context: 'Higher CPI signals inflation — gold often acts as a hedge; deflation weakens it.',
  },
  {
    key: 'dollarIndex',
    label: 'Dollar Index',
    suffix: '',
    context: 'A stronger dollar typically pressures gold and commodity-priced FX pairs.',
  },
];

function FundamentalsTile({ indicator, obs }: { indicator: IndicatorDef; obs: FredObservation | null }) {
  return (
    <StatTile
      label={indicator.label}
      value={obs ? `${obs.value.toFixed(2)}${indicator.suffix}` : 'N/A'}
      hint={
        <>
          {obs ? <span className="block">As of {formatDate(`${obs.date}T00:00:00Z`, { year: true })}</span> : null}
          <span className="mt-1.5 block leading-snug">{indicator.context}</span>
        </>
      }
    />
  );
}

export function FundamentalsPanel({ status, fundamentals, errorMessage, notConfigured = false, onRetry }: FundamentalsPanelProps) {
  if (status === 'loading') {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-20 skeleton rounded-lg" />
        ))}
      </div>
    );
  }

  if (notConfigured) {
    return (
      <EmptyState
        compact
        title="Macro data isn't connected here"
        description="The Fed funds rate, real yield, CPI and dollar index come from the St. Louis Fed (FRED) API, which this server hasn't been given a key for."
      />
    );
  }

  if (status === 'error' || !fundamentals) {
    return (
      <ErrorState message={errorMessage ?? 'Fundamentals are unavailable right now.'} onRetry={onRetry} />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {INDICATORS.map((ind) => (
        <FundamentalsTile key={ind.key} indicator={ind} obs={fundamentals[ind.key]} />
      ))}
    </div>
  );
}
