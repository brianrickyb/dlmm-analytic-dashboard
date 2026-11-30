import { buildServer } from './app.js';

// Local and long-running entry. Vercel uses api/index.js, which builds the same app without listen().
async function main() {
  const app = await buildServer();
  const port = Number(process.env.PORT ?? 4000);
  try {
    await app.listen({ port, host: '0.0.0.0' });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
