import type { MarketNewsPost } from '../types/market';
import { NewsFeed } from './NewsFeed';

interface MarketNewsListProps {
  status: 'loading' | 'error' | 'ready';
  posts: MarketNewsPost[];
  errorMessage?: string;
  onRetry: () => void;
}

/** Gold / FX headlines. Sentiment here is the FinBERT tag, which can be missing per headline. */
export function MarketNewsList({ status, posts, errorMessage, onRetry }: MarketNewsListProps) {
  return (
    <NewsFeed
      status={status}
      items={posts.map((p) => ({
        id: p.id,
        title: p.title,
        url: p.url,
        sourceTitle: p.sourceTitle,
        publishedAt: p.publishedAt,
        sentiment: p.mlSentiment?.sentiment ?? null,
      }))}
      errorMessage={errorMessage ?? 'News is unavailable right now.'}
      emptyMessage="No gold or forex news found right now."
      onRetry={onRetry}
    />
  );
}
