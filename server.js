// Saudvex storefront API + SPA server.
import './lib/env.js'; // load .env (if present) before anything reads process.env
import http from 'node:http';
import { createApp } from './lib/app.js';

const PORT = Number(process.env.PORT || 3001);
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
    server.close(() => process.exit(0));
  });
}
