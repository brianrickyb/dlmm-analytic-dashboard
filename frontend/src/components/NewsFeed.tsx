import { timeAgo } from '../lib/format';
import { Badge } from './ui/Badge';
import { Skeleton } from './ui/Skeleton';
import { EmptyState, ErrorState } from './ui/StateViews';

export type Sentiment = 'positive' | 'negative' | 'neutral';

const SENTIMENT_BADGE: Record<Sentiment, { variant: 'good' | 'critical' | 'neutral'; label: string }> = {
  positive: { variant: 'good', label: 'Positive' },
  negative: { variant: 'critical', label: 'Negative' },
  neutral: { variant: 'neutral', label: 'Neutral' },
};

export interface FeedItem {
  id: string | number;
  title: string;
  url: string;
  sourceTitle: string;
  publishedAt: string;
  /** null → "sentiment unavailable" */
  sentiment: Sentiment | null;
}

interface NewsFeedProps {
  status: 'loading' | 'error' | 'ready';
  items: FeedItem[];
  errorMessage?: string;
  emptyMessage: string;
  onRetry: () => void;
}

/** One list for every headline feed: sentiment badge, source, age, a single link target. */
export function NewsFeed({ status, items, errorMessage, emptyMessage, onRetry }: NewsFeedProps) {
  if (status === 'loading') {
    return (
      <div className="overflow-hidden rounded-lg border border-line bg-card" role="status" aria-label="Loading news">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-2 border-b border-line px-4 py-3.5 last:border-b-0">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-40" />
          </div>
        ))}
      </div>
    );
  }

  if (status === 'error') return <ErrorState title="Couldn't load news" message={errorMessage} onRetry={onRetry} />;
  if (items.length === 0) return <EmptyState compact title={emptyMessage} />;

  return (
    <ul className="overflow-hidden rounded-lg border border-line bg-card shadow-card">
      {items.map((item) => {
        const badge = item.sentiment ? SENTIMENT_BADGE[item.sentiment] ?? SENTIMENT_BADGE.neutral : null;
        return (
          <li key={item.id} className="border-b border-line last:border-b-0">
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 px-4 py-3.5 transition-colors hover:bg-card2">
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug text-fg group-hover:text-accent">{item.title}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                  {badge ? <Badge variant={badge.variant}>{badge.label}</Badge> : <Badge variant="neutral">No sentiment</Badge>}
                  <span className="truncate">{item.sourceTitle}</span>
                  <span aria-hidden="true">·</span>
                  <time dateTime={item.publishedAt}>{timeAgo(item.publishedAt)}</time>
                </div>
              </div>
              <span aria-hidden="true" className="mt-0.5 text-muted opacity-0 transition-opacity group-hover:opacity-100">
                ↗
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
