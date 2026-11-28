export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

/** Thrown for a 401 so callers can sign the user out. */
export class UnauthorizedError extends Error {}
/** Thrown for a 404 so pages can show "not found" instead of a generic error. */
export class NotFoundError extends Error {}

interface RequestOptions {
  /** Query-string params; undefined / empty values are skipped. */
  query?: Record<string, string | number | undefined>;
  /** Message used when the response carries no `{ error }` string. */
  fallback: string;
  init?: RequestInit;
  signal?: AbortSignal;
}

/**
 * The single fetch path for the backend: base URL, query params, abort, safe JSON parsing
 * (a proxy's HTML 502 must not surface as "Unexpected token <"), and status → error mapping.
 */
export async function request<T>(path: string, { query, fallback, init, signal }: RequestOptions): Promise<T> {
  const url = new URL(path, API_BASE_URL);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') url.searchParams.set(key, String(value));
  }

  const response = await fetch(url.toString(), { ...init, signal });

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // non-JSON body (HTML error page, empty 204) — fall through to status handling
  }

  if (!response.ok) {
    const serverMessage = (body as { error?: unknown } | null)?.error;
    const message = typeof serverMessage === 'string' ? serverMessage : fallback;
    if (response.status === 401) throw new UnauthorizedError(message);
    if (response.status === 404) throw new NotFoundError(message);
    throw new Error(message);
  }
  if (body === null) throw new Error(fallback);
  return body as T;
}
