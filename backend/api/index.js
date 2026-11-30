// Vercel serverless entry. `npm run build` compiles src/ to dist/ first; every path is rewritten
// here (vercel.json), and the request is handed to the same Fastify app the local server runs.
// One app per function instance, so in-memory caches and rate limits are per instance.
import { buildServer } from '../dist/app.js';

let ready;

export default async function handler(req, res) {
  ready ??= buildServer().then(async (app) => {
    await app.ready();
    return app;
  });
  const app = await ready;
  app.server.emit('request', req, res);
}
