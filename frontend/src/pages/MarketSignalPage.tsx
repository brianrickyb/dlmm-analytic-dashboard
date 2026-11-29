import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { TradingViewChart } from '../components/TradingViewChart';
import { DirectionSignal } from '../components/DirectionSignal';
import { FundamentalsPanel } from '../components/FundamentalsPanel';
import { NewsFeed } from '../components/NewsFeed';
import { TechnicalPanel } from '../components/TechnicalPanel';
import { StatTile } from '../components/ui/Stat';
import { fetchMarketSignal } from '../lib/api/markets';
import { formatPairPrice } from '../lib/format';
import { DEFAULT_MARKET_KEY, MARKET_OPTIONS, getMarketOption, type MarketOption } from '../lib/markets';
import { useAsync, type AsyncStatus } from '../lib/useAsync';
import { PageHeader } from '../components/ui/PageHeader';
import { LabsNotice } from '../components/LabsNotice';
import { Section } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Callout } from '../components/ui/StateViews';
import { Disclosure } from '../components/ui/Disclosure';
import { segmentGroupClass, segmentItemClass } from '../components/ui/SegmentedControl';
import { cn } from '../components/ui/cn';
import type { MarketSignalResponse } from '../types/market';

type SectionKey = 'technical' | 'technicalSignal' | 'direction' | 'fundamentals' | 'news';

/**
 * One rule for every panel: it follows the request's status, but a successful response whose
 * section came back without data is that section's error (the backend reports per-section errors).
 */
function section<K extends SectionKey>(status: AsyncStatus, signal: MarketSignalResponse | null | undefined, requestError: string | undefined, key: K) {
  const part = signal?.[key];
  return {
    status: (status === 'ready' && !part?.data ? 'error' : status) as AsyncStatus,
    data: (part?.data ?? null) as NonNullable<MarketSignalResponse[K]['data']> | null,
    error: status === 'error' ? requestError : part?.error,
    notConfigured: Boolean(part && 'notConfigured' in part && part.notConfigured),
  };
}

export function MarketSignalPage() {
  const params = useParams<{ symbol?: string }>();
  const market: MarketOption | null = getMarketOption(params.symbol);

  const { status, data: signal, error: requestError, retry } = useAsync(
    (abort) => (market ? fetchMarketSignal(market.key, abort) : Promise.resolve(null)),
    [market?.key],
    { fallbackError: 'Failed to load market signal.', cacheKey: market ? `market:${market.key}` : undefined },
  );

  const newsItems = useMemo(
    () =>
      (signal?.news.data ?? []).map((p) => ({
        id: p.id,
        title: p.title,
        url: p.url,
        sourceTitle: p.sourceTitle,
        publishedAt: p.publishedAt,
        // FinBERT tag — can be missing per headline.
        sentiment: p.mlSentiment?.sentiment ?? null,
      })),
    [signal],
  );

  if (!market) {
    return <Navigate to={`/markets/${DEFAULT_MARKET_KEY}`} replace />;
  }

  const key = market.key;
  const isGold = key === 'xau';
  const technical = section(status, signal, requestError, 'technical');
  const technicalSignal = section(status, signal, requestError, 'technicalSignal');
  const direction = section(status, signal, requestError, 'direction');
  const fundamentals = section(status, signal, requestError, 'fundamentals');
  const news = section(status, signal, requestError, 'news');

  return (
    <div className="page-enter space-y-8">
      <LabsNotice />
      <PageHeader
        eyebrow="Labs · Forex & Gold"
        title={`${market.pair} Market Signal`}
        description={`${market.label} price, a technical readout with directional signal, live news sentiment,${isGold ? ' an experimental ML direction signal,' : ''} and macro fundamentals — all in one place.`}
        actions={
          signal?.price ? (
            <div className="min-w-50">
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
        <ul className={segmentGroupClass}>
          {MARKET_OPTIONS.map((option) => {
            const active = option.key === key;
            return (
              <li key={option.key}>
                <Link to={`/markets/${option.key}`} aria-current={active ? 'page' : undefined} className={cn('block font-mono font-semibold', segmentItemClass(active))}>
                  {option.pair}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Callout title="Not financial advice.">
        Everything on this page — prices, technicals, sentiment, and fundamentals — is for informational and educational purposes only, not a
        recommendation to buy, sell, or hold any asset.
        {isGold
          ? ` The ML direction model's real backtested accuracy on its 5-day horizon (51.7% mean across 2020-2024) is below a 55.6% naive baseline — it does not demonstrate an edge over simply guessing the more common outcome.`
          : ' The directional signals are descriptive, not predictive.'}{' '}
        Always do your own research.
      </Callout>

      <TradingViewChart key={key} symbol={market.tvSymbol} />

      <Section title="Technical Readout">
        <TechnicalPanel status={technical.status} technical={technical.data} errorMessage={technical.error} onRetry={retry} />
      </Section>

      <Section title="Directional Signal">
        <DirectionSignal
          status={isGold ? direction.status : 'ready'}
          direction={isGold ? direction.data : null}
          errorMessage={isGold ? direction.error : undefined}
          technicalSignalStatus={technicalSignal.status}
          technicalSignal={technicalSignal.data}
          technicalSignalError={technicalSignal.error}
          onRetry={retry}
        />
      </Section>

      <Section title="Macro Fundamentals">
        <FundamentalsPanel
          status={fundamentals.status}
          fundamentals={fundamentals.data}
          errorMessage={fundamentals.error}
          notConfigured={fundamentals.notConfigured}
          onRetry={retry}
        />
      </Section>

      <Section title="Gold & Forex News">
        <NewsFeed
          status={news.status}
          items={newsItems}
          errorMessage={news.error ?? 'News is unavailable right now.'}
          emptyMessage="No gold or forex news found right now."
          onRetry={retry}
        />
      </Section>

      <Disclosure summary="How this page works">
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
      </Disclosure>
    </div>
  );
}
