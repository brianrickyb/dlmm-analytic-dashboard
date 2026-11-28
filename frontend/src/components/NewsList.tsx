import type { NewsPost } from '../types/news';
import { NewsFeed } from './NewsFeed';

interface NewsListProps {
  status: 'loading' | 'error' | 'ready';
  posts: NewsPost[];
  errorMessage?: string;
  onRetry: () => void;
}

export function NewsList({ status, posts, errorMessage, onRetry }: NewsListProps) {
  return (
    <NewsFeed
      status={status}
      items={posts.map((p) => ({ id: p.id, title: p.title, url: p.url, sourceTitle: p.sourceTitle, publishedAt: p.publishedAt, sentiment: p.sentiment }))}
      errorMessage={errorMessage ?? 'Failed to load news.'}
      emptyMessage="No news matches the current filter."
      onRetry={onRetry}
    />
  );
}
