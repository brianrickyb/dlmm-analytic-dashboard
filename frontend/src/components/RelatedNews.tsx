import type { PoolTokenNews } from '../types/pool';
import { timeAgo } from '../lib/format';
import { Card, CardHeader } from './ui/Card';
import { Skeleton } from './ui/Skeleton';
import { ErrorState } from './ui/StateViews';

interface RelatedNewsProps {
  status: 'loading' | 'error' | 'ready';
  tokens: PoolTokenNews[];
  errorMessage?: string;
  onRetry: () => void;
}

export function RelatedNews({ status, tokens, errorMessage, onRetry }: RelatedNewsProps) {
  const total = tokens.reduce((n, t) => n + t.articles.length, 0);

  return (
    <Card>
      <CardHeader title="Related news" subtitle="Recent coverage of this pool's tokens" />

      {status === 'loading' ? (
        <div className="space-y-3" role="status" aria-label="Loading related news">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      ) : status === 'error' ? (
        <ErrorState title="Couldn't load news" message={errorMessage} onRetry={onRetry} />
      ) : total === 0 ? (
        <p className="text-sm text-muted">No recent coverage for {tokens.map((t) => t.symbol).join(' or ') || 'these tokens'}.</p>
      ) : (
        <div className="space-y-4">
          {tokens
            .filter((t) => t.articles.length > 0)
            .map((token) => (
              <div key={token.symbol}>
                <h3 className="mb-1.5 font-mono text-2xs font-semibold uppercase tracking-wider text-muted">{token.symbol}</h3>
                <ul className="-mx-2 space-y-0.5">
                  {token.articles.map((article) => (
                    <li key={article.url}>
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block rounded-md px-2 py-2 transition-colors hover:bg-card2"
                      >
                        <span className="line-clamp-2 text-sm font-medium text-fg group-hover:text-accent">{article.title}</span>
                        <span className="mt-0.5 block text-2xs text-muted">{timeAgo(article.publishedAt)} ↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}
    </Card>
  );
}
