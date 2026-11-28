import { useMemo, useState } from 'react';
import { PositioningTable } from '../components/PositioningTable';
import { TrendingWatch } from '../components/TrendingWatch';
import { PumpWatch } from '../components/PumpWatch';
import { TradingViewTickerTape } from '../components/TradingViewTickerTape';
import { fetchMajors, fetchTrending, fetchPumpWatch } from '../lib/api/screener';
import { useAsync } from '../lib/useAsync';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Card';
import { SearchInput } from '../components/ui/Input';
import { SkeletonRows } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/StateViews';
import { Badge } from '../components/ui/Badge';

export function ScreenerPage() {
  const majors = useAsync(fetchMajors, [], 'Failed to load market positioning.');
  const trending = useAsync(fetchTrending, [], 'Failed to load trending coins.');
  const pump = useAsync(fetchPumpWatch, [], 'Failed to load pump watch.');

  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();

  const filteredPairs = useMemo(
    () => (majors.data?.pairs ?? []).filter((p) => !query || p.symbol.toLowerCase().includes(query)),
    [majors.data, query],
  );
  const filteredTrending = useMemo(
    () => (trending.data ?? []).filter((c) => !query || c.symbol.toLowerCase().includes(query) || c.name.toLowerCase().includes(query)),
    [trending.data, query],
  );
  const filteredPumpCandidates = useMemo(
    () => (pump.data ?? []).filter((c) => !query || c.symbol.toLowerCase().includes(query)),
    [pump.data, query],
  );

  return (
    <div className="page-enter space-y-8">
      <PageHeader
        title="Screener"
        description="Three independent signals: futures positioning on major pairs, coins with a spike in search interest, and freshly created pools with an unusual price move. None of this is investment advice."
      />

      <div className="sticky top-14 z-10 -mx-4 space-y-3 bg-bg/85 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8">
        <SearchInput value={search} onValueChange={setSearch} label="Search symbol across all panels" placeholder="Search a symbol across all panels — e.g. SOL" />
      </div>

      <TradingViewTickerTape />

      <Section title="Market positioning" description="Share of accounts long vs. short and the current funding rate on perpetual futures. Highlighted rows lean hardest one way.">
        {majors.status === 'loading' ? (
          <SkeletonRows rows={5} />
        ) : majors.status === 'error' ? (
          <ErrorState title="Couldn't load positioning" message={majors.error} onRetry={majors.retry} />
        ) : (
          <PositioningTable pairs={filteredPairs} topLongSymbols={majors.data!.topLongSymbols} topShortSymbols={majors.data!.topShortSymbols} />
        )}
      </Section>

      <Section
        title="Trending / narrative watch"
        description="Search-interest signal from CoinGecko — not a return-potential score. Sorted smallest / most speculative market cap first."
      >
        <TrendingWatch status={trending.status} coins={filteredTrending} errorMessage={trending.error} onRetry={trending.retry} />
      </Section>

      <Section
        title={
          <span className="inline-flex items-center gap-2">
            Pump watch <Badge variant="warning">High risk</Badge>
          </span>
        }
        description={
          <>
            Pools created in the last 72 hours with a 6h price move of 25%+ and meaningful volume, computed from raw on-chain data across every
            network GeckoTerminal indexes. A <span className="font-semibold text-fg">News</span> tag means an article from the last 48h was found
            for that token. Verify independently.
          </>
        }
      >
        <PumpWatch status={pump.status} candidates={filteredPumpCandidates} errorMessage={pump.error} onRetry={pump.retry} />
      </Section>
    </div>
  );
}
