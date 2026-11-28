import type { NewsPost, NewsSource } from '../../types/news';
import { request } from './client';

export async function fetchNews(params: { currencies?: string; source?: NewsSource }, signal?: AbortSignal): Promise<NewsPost[]> {
  const body = await request<{ posts: NewsPost[] }>('/api/news', {
    query: { currencies: params.currencies, source: params.source },
    fallback: 'Failed to load news.',
    signal,
  });
  return body.posts;
}
