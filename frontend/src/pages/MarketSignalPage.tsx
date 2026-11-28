import { Link, Navigate, useParams } from 'react-router-dom';
import { TradingViewChart } from '../components/TradingViewChart';
import { DirectionSignal } from '../components/DirectionSignal';
import { FundamentalsPanel } from '../components/FundamentalsPanel';
import { MarketNewsList } from '../components/MarketNewsList';
import { TechnicalPanel } from '../components/TechnicalPanel';
import { StatTile } from '../components/ui/Stat';
import { fetchMarketSignal } from '../lib/api/markets';
import { formatPairPrice } from '../lib/format';
import { DEFAULT_MARKET_KEY, MARKET_OPTIONS, getMarketOption, type MarketOption } from '../lib/markets';
import { useAsync } from '../lib/useAsync';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { cn } from '../components/ui/cn';

type FetchStatus = 'loading' | 'error' | 'ready';

export function MarketSignalPage() {
  const params = useParams<{ symbol?: string }>();
  const market: MarketOption | null = getMarketOption(params.symbol);

  const { status: signalStatus, data: signal, error: signalError, retry } = useAsync(
    () => (market ? fetchMarketSignal(market.key) : Promise.resolve(null)),
    [market?.key],
    'Failed to load market signal.',
  );

  if (!market) {
    return <Navigate to={`/markets/${DEFAULT_MARKET_KEY}`} replace />;
  }

  const key = market.key;

  const technicalStatus: FetchStatus = signalStatus === 'ready' && !signal?.technical.data ? 'error' : signalStatus;
  const technicalSignalStatus: FetchStatus = signalStatus === 'ready' && !signal?.technicalSignal.data ? 'error' : signalStatus;
  const directionStatus: FetchStatus = signalStatus === 'ready' && !signal?.direction.data ? 'error' : signalStatus;
  const fundamentalsStatus: FetchStatus = signalStatus === 'ready' && !signal?.fundamentals.data ? 'error' : signalStatus;
  const newsStatus: FetchStatus = signalStatus === 'ready' && !signal?.news.data ? 'error' : signalStatus;

  return (
    <div className="page-enter space-y-8">
      <PageHeader
        eyebrow="Forex & Gold"
        title={`${market.pair} Market Signal`}
        description={`${market.label} price, a technical readout with directional signal, live news sentiment,${key === 'xau' ? ' an experimental ML direction signal,' : ''} and macro fundamentals — all in one place.`}
        actions={
          signal?.price ? (
            <div className="min-w-[200px]">
              <StatTile label={`Spot (${market.pair})`} value={formatPairPrice(signal.price.close, market.quoteCurrency)} variant="hero" />
              <p className="mt-1.5 flex items-center justify-end gap-2 text-xs text-muted">
                As of {signal.freshness.asOf}
                {signal.freshness.stale ? <Badge variant="warning">stale</Badge> : null}
              </p>
            </div>
          ) : null
        }
      />

      <nav aria-label="Markets" className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="inline-flex gap-0.5 rounded-md border border-line bg-surface p-0.5">
          {MARKET_OPTIONS.map((option) => {
            const active = option.key === key;
            return (
              <li key={option.key}>
                <Link
                  to={`/markets/${option.key}`}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'block whitespace-nowrap rounded-[5px] px-3 py-1.5 font-mono text-xs font-semibold transition-colors',
                    active ? 'bg-accent-subtle text-accent shadow-[inset_0_0_0_1px_var(--green-glow)]' : 'text-muted hover:bg-card2 hover:text-fg',
                  )}
                >
                  {option.pair}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div role="note" className="flex gap-3 rounded-lg border border-warn/30 bg-warn-subtle p-4 text-sm">
        <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="mt-0.5 flex-shrink-0 text-warn" aria-hidden="true">
          <path d="M10.3 3.9 1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0zM12 9v4M12 17h.01" />
        </svg>
        <div>
          <p className="font-semibold text-fg">Not financial advice.</p>
          <p className="mt-1 text-muted">
            Everything on this page — prices, technicals, sentiment, and fundamentals — is for informational and educational purposes only, not a
            recommendation to buy, sell, or hold any asset.
            {key === 'xau'
              ? ` The ML direction model's real backtested accuracy on its 5-day horizon (51.7% mean across 2020-2024) is below a 55.6% naive baseline — it does not demonstrate an edge over simply guessing the more common outcome.`
              : ' The directional signals are descriptive, not predictive.'}{' '}
            Always do your own research.
          </p>
        </div>
      </div>

      <TradingViewChart key={key} symbol={market.tvSymbol} />

      <Section title="Technical Readout">
        <TechnicalPanel
          status={technicalStatus}
          technical={signal?.technical.data ?? null}
          errorMessage={signalStatus === 'error' ? signalError : signal?.technical.error}
          onRetry={retry}
        />
      </Section>

      <Section title="Directional Signal">
        <DirectionSignal
          status={key === 'xau' ? directionStatus : 'ready'}
          direction={key === 'xau' ? (signal?.direction.data ?? null) : null}
          errorMessage={key === 'xau' ? (signalStatus === 'error' ? signalError : signal?.direction.error) : undefined}
          technicalSignalStatus={technicalSignalStatus}
          technicalSignal={signal?.technicalSignal.data ?? null}
          technicalSignalError={signalStatus === 'error' ? signalError : signal?.technicalSignal.error}
          onRetry={retry}
        />
      </Section>

      <Section title="Macro Fundamentals">
        <FundamentalsPanel
          status={fundamentalsStatus}
          fundamentals={signal?.fundamentals.data ?? null}
          errorMessage={signalStatus === 'error' ? signalError : signal?.fundamentals.error}
          onRetry={retry}
        />
      </Section>

      <Section title="Gold & Forex News">
        <MarketNewsList
          status={newsStatus}
          posts={signal?.news.data ?? []}
          errorMessage={signalStatus === 'error' ? signalError : signal?.news.error}
          onRetry={retry}
        />
      </Section>

      <details className="group rounded-lg border border-line bg-card text-sm shadow-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg p-4 font-semibold text-fg hover:bg-card2 [&::-webkit-details-marker]:hidden">
          How this page works
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="text-muted transition-transform group-open:rotate-180" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </summary>
        <div className="space-y-2 border-t border-line p-4 text-muted">
          <p>
            <strong className="text-fg">Prices:</strong> daily OHLCV bars merged by
            the backend — gold combines a multi-decade spot dataset with a live COMEX futures tail,
            while FX pairs and the dollar index come straight from Yahoo Finance's public chart API.
            The newest bar updates intraday during each market's trading session; anything older
            than a week is flagged STALE rather than silently shown as current.
          </p>
          <p>
            <strong className="text-fg">Technical readout:</strong> four standard
            indicators computed from daily closes with the exact definitions the ML model uses —
            RSI(14) with Wilder smoothing, SMA(10)/SMA(50) crossover, 10-day momentum, and 14-day
            return volatility. Descriptive only.
          </p>
          <p>
            <strong className="text-fg">Directional signal (all markets):</strong> a
            deterministic composite of RSI, MA crossover, and momentum — transparent and identical
            for every market. RSI contributes a signal when overbought (&gt;70) or oversold (&lt;30),
            the MA crossover confirms the trend direction, and momentum adds short-term confirmation.
            The confidence score reflects how many indicators agree. This is descriptive, not predictive.
          </p>
          {key === 'xau' && (
            <p>
              <strong className="text-fg">ML direction signal (gold only):</strong> a
              self-trained classifier predicting whether XAU/USD will be higher 5 trading days out,
              using 22 years of daily closes. Walk-forward evaluated on 5 yearly folds (2020-2024):
              mean accuracy 51.7%, versus a 55.6% naive baseline. It does not currently demonstrate a
              real edge — this is the honest, real result of the evaluation, not a placeholder.
            </p>
          )}
          <p>
            <strong className="text-fg">News sentiment:</strong> each headline's
            sentiment tag is generated by FinBERT (a model pretrained specifically on financial
            text), run against the headline only — not the full article.
          </p>
          <p>
            <strong className="text-fg">Fundamentals:</strong> the Fed funds rate,
            10-year real yield, CPI, and a broad dollar index, sourced from the Federal Reserve's
            FRED database — commonly cited drivers across gold and FX, shown for context.
          </p>
          <p>See the disclaimer above — none of this is investment advice.</p>
        </div>
      </details>
    </div>
  );
}
