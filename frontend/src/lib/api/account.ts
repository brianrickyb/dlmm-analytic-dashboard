const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

/** Thrown when the backend rejects the session token, so the caller can sign out. */
export class UnauthorizedError extends Error {}

export async function fetchAccount(accessToken: string): Promise<{ email: string }> {
  const response = await fetch(new URL('/api/account/me', API_BASE_URL).toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (response.status === 401) throw new UnauthorizedError('Your session has expired.');

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error('Failed to load account.');
  }
  if (!response.ok) {
    const message = typeof (body as { error?: unknown })?.error === 'string' ? (body as { error: string }).error : 'Failed to load account.';
    throw new Error(message);
  }
  return body as { email: string };
}
