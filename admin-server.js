// Saudvex admin portal server.
// Serves the same single-page build (admin routes live under /admin) and the
// token-protected admin API on a dedicated port.
import './lib/env.js'; // load .env (if present) before anything reads process.env
import http from 'node:http';
import { createApp } from './lib/app.js';
import { store } from './lib/store.js';

const PORT = Number(process.env.ADMIN_PORT || 3003);

// Hydrate the shared store before serving the admin portal.
await store.init();
const app = createApp();

const server = http.createServer(app);

server.listen(PORT, () => {
  console.log(`Saudvex admin portal listening on http://localhost:${PORT}/admin/login`);
  console.log(`  summary:  http://localhost:${PORT}/api/admin/summary (x-admin-token required)`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`\nSaudvex admin server shutting down (${sig}).`);
    server.close(async () => {
      await store.close();
      process.exit(0);
    });
  });
}
