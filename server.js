// Saudvex storefront API + SPA server.
import './lib/env.js'; // load .env (if present) before anything reads process.env
import http from 'node:http';
import { createApp } from './lib/app.js';
import { store } from './lib/store.js';

const PORT = Number(process.env.PORT || 3001);

// Hydrate the store (PostgreSQL when DATABASE_URL is set, else the local file)
// before the server starts accepting requests.
await store.init();

// Make the active persistence backend obvious in the host's logs. The most
// common cause of "accounts disappear after a deploy" is a Postgres connection
// that is configured but unreachable, which silently drops the app onto the
// ephemeral file store.
{
  const p = store.transportInfo;
  if (p.degraded) {
    console.error(
      `[startup] persistence=DEGRADED (ephemeral file store) — DATABASE_URL is set ` +
        `but PostgreSQL is unreachable: ${p.reason}`,
    );
  } else {
    console.log(`[startup] persistence=${p.transport} (persistent=${p.persistent})`);
  }
}

const app = createApp();

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Saudvex API + storefront listening on http://localhost:${PORT}`);
  console.log(`  health:   http://localhost:${PORT}/api/health`);
  console.log(`  prices:   http://localhost:${PORT}/api/prices`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`\nSaudvex server shutting down (${sig}).`);
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  });
}
