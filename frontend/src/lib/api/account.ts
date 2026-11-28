import { request } from './client';

export { UnauthorizedError } from './client';

export function fetchAccount(accessToken: string, signal?: AbortSignal): Promise<{ email: string }> {
  return request<{ email: string }>('/api/account/me', {
    fallback: 'Failed to load account.',
    init: { headers: { Authorization: `Bearer ${accessToken}` } },
    signal,
  });
}
