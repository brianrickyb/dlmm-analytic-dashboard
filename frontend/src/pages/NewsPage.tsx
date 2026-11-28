import { useEffect, useState } from 'react';
import { NewsFilters } from '../components/NewsFilters';
import { NewsList } from '../components/NewsList';
import { fetchNews } from '../lib/api/news';
import { useAsync } from '../lib/useAsync';
import { PageHeader } from '../components/ui/PageHeader';
import { Disclosure } from '../components/ui/Disclosure';
import type { NewsSource } from '../types/news';

/** Delay a fast-changing value (typing) so it only triggers work once the user pauses. */
function useDebounced<T>(value: T, ms = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export function NewsPage() {
  const [currencies, setCurrencies] = useState('');
  const [source, setSource] = useState<NewsSource | undefined>(undefined);
  const debouncedCurrencies = useDebounced(currencies.trim());

  const news = useAsync(
    () => fetchNews({ currencies: debouncedCurrencies || undefined, source }),
    [debouncedCurrencies, source],
    'Failed to load news.',
  );

  return (
    <div className="page-enter space-y-6">
      <PageHeader
        title="Crypto news"
        description="Live headlines aggregated from CoinDesk, Cointelegraph, The Block, and Decrypt, each tagged with a rough sentiment read."
      />
      <NewsFilters currencies={currencies} onCurrenciesChange={setCurrencies} source={source} onSourceChange={setSource} />
      <NewsList status={news.status} posts={news.data ?? []} errorMessage={news.error} onRetry={news.retry} />
      <Disclosure summary="How to read crypto news">
          <p>
            <strong className="text-fg">Bullish</strong> means sentiment that
            price will rise; <strong className="text-fg">bearish</strong> means
            sentiment it will fall.
          </p>
          <p>
            <strong className="text-fg">FUD</strong> (Fear, Uncertainty, Doubt)
            is news that spreads fear and can trigger panic selling.{' '}
            <strong className="text-fg">FOMO</strong> (Fear Of Missing Out) is
            the urge to buy quickly so you don't miss a rally — it often leads people to buy right
            at the peak.
          </p>
          <p>
            Crypto markets are heavily sentiment-driven: regulation news, institutional adoption,
            hacks, and similar events can shift perceived risk fast, triggering mass buying or
            selling.
          </p>
          <p>
            This page aggregates several outlets (CoinDesk, Cointelegraph, The Block, Decrypt) so
            you're not relying on one outlet's bias or blind spots.
          </p>
          <p>
            The sentiment tag (Positive/Negative/Neutral) on each headline is a simple keyword
            match against the title only — not the full article, and not AI analysis. Treat it
            as a rough scan aid, not a signal.
          </p>
</Disclosure>
    </div>
  );
}
