import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotFoundError, UnauthorizedError, request } from './client';

function mockFetch(status: number, body: string, contentType = 'application/json') {
  const fetchMock = vi.fn().mockResolvedValue(new Response(body, { status, headers: { 'Content-Type': contentType } }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('request', () => {
  it('builds the URL with query params, skipping empty values, and passes the abort signal', async () => {
    const fetchMock = mockFetch(200, '{"ok":true}');
    const controller = new AbortController();
    await request('/api/news', { query: { currencies: 'SOL', source: undefined, empty: '' }, fallback: 'x', signal: controller.signal });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/news\?currencies=SOL$/);
    expect(init.signal).toBe(controller.signal);
  });

  it('uses the server error message when present', async () => {
    mockFetch(500, '{"error":"Upstream timed out"}');
    await expect(request('/x', { fallback: 'Failed.' })).rejects.toThrow('Upstream timed out');
  });

  it('falls back cleanly on a non-JSON error page instead of a JSON parse error', async () => {
    mockFetch(502, '<html>Bad gateway</html>', 'text/html');
    await expect(request('/x', { fallback: 'Failed to load pools.' })).rejects.toThrow('Failed to load pools.');
  });

  it('maps 401 and 404 to typed errors', async () => {
    mockFetch(401, '{}');
    await expect(request('/x', { fallback: 'f' })).rejects.toBeInstanceOf(UnauthorizedError);
    mockFetch(404, '{"error":"Pool not found."}');
    await expect(request('/x', { fallback: 'f' })).rejects.toBeInstanceOf(NotFoundError);
  });
});
