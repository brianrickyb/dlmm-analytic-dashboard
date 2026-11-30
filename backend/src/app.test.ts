import { afterEach, describe, expect, it } from 'vitest';
import { buildServer } from './app.js';

let app: Awaited<ReturnType<typeof buildServer>> | undefined;
afterEach(async () => { await app?.close(); app = undefined; });

describe('buildServer', () => {
  it('builds a ready app without listening, as the Vercel entry needs', async () => {
    app = await buildServer();
    await app.ready();
    expect(app.server.listening).toBe(false);
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('serves JSON with a CSP that lets nothing load', async () => {
    app = await buildServer();
    const response = await app.inject({ method: 'GET', url: '/health' });
    expect(response.headers['content-security-policy']).toContain("default-src 'none'");
    expect(response.headers['content-security-policy']).not.toContain('unsafe-eval');
  });

  it('only echoes allow-listed origins when CORS_ALLOWED_ORIGINS is set', async () => {
    process.env.CORS_ALLOWED_ORIGINS = 'https://binwise.example';
    try {
      app = await buildServer();
      const ok = await app.inject({ method: 'GET', url: '/health', headers: { origin: 'https://binwise.example' } });
      const bad = await app.inject({ method: 'GET', url: '/health', headers: { origin: 'https://evil.example' } });
      expect(ok.headers['access-control-allow-origin']).toBe('https://binwise.example');
      expect(bad.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      delete process.env.CORS_ALLOWED_ORIGINS;
    }
  });
});
