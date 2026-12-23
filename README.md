# Saudvex

A bilingual (Arabic / English) precious-metals marketplace for physical gold & silver bullion — a **Vite 6 + React 19** storefront backed by a dependency-free **Node.js** API.

## Highlights

- **Storefront** — live spot prices, product catalogue, a buy/sell calculator, cart & checkout, order tracking and a full customer account area (vault, orders, tax statements, verification, notifications).
- **Admin portal** — dashboard, orders, inventory, products, pricing, customers, KYC verification, payments, promotions, tax, support inbox, staff, audit logs and settings, all under `/admin`.
- **Support** — an in-app customer ↔ admin chat plus a public Contact form that opens a ticket directly in the admin inbox.
- **Bilingual & RTL** — complete Arabic / English localisation with right-to-left layout support.
- **Flexible persistence** — runs with no database server by default (encrypted local file), or persist to PostgreSQL / Neon in production so data survives redeploys.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Vite 6, React 19, React Router 7 |
| Backend | Node.js (>= 20), built-in `http` module — no framework |
| Data | Encrypted JSON store, or PostgreSQL / Neon (`lib/store.js`) |
| Styling | Hand-authored CSS built on design tokens |

## Getting started

Prerequisites: **Node.js 20+** and npm.

```bash
npm install
cp .env.example .env    # Windows: copy .env.example .env
```

Then start the processes in separate terminals:

```bash
npm run dev      # Vite dev server (storefront)   → http://localhost:3000
npm run server   # Storefront API                  → http://localhost:3001
npm run admin    # Admin portal API                → http://localhost:3003
```

Vite proxies `/api` on port `3000` to the API on port `3001`.

## Production

```bash
npm run build    # compile the SPA into dist/
npm start        # serve the API + built SPA on :3001
```

`server.js` serves both the JSON API and the compiled single-page app (with SPA fallback) from a single port — ideal for one-service hosts.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server (storefront) |
| `npm run server` | Storefront API server |
| `npm run admin` | Admin portal server |
| `npm run build` | Production build into `dist/` |
| `npm start` | Serve the API + built SPA |
| `npm run preview` | Preview the production build |

## Environment variables

All configuration lives in `.env` (see `.env.example`). **Never commit real secrets.**

| Variable | Purpose |
| --- | --- |
| `PORT` / `ADMIN_PORT` | API ports (default `3001` / `3003`) |
| `DATA_DIR` | Directory for the encrypted data store (used when `DATABASE_URL` is unset) |
| `DATABASE_URL` | PostgreSQL / Neon connection string — enables persistent storage |
| `SESSION_SECRET` | Session signing secret |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Staff console sign-in. Blank uses the built-in default; set your own to change it |
| `ADMIN_TOKEN` | Break-glass credential, accepted instead of a staff session |
| `SERVE_STATIC` | Set `false` on Render so the API process serves `/api/*` only (Cloudflare hosts the SPA) |
| `BACKEND_URL` | Cloudflare **Worker** variable: origin that `/api/*` is proxied to (e.g. `https://saudvex.onrender.com`). Set in the Cloudflare dashboard, not here |
| `GOLD_API_KEY` / `GOLD_API_URL` / `SILVER_API_URL` | Live spot feed (falls back to an indicative feed when unset) |
| `SELL_WORKFLOW_ENABLED`, `IDENTITY_PROVIDER_ENABLED`, `CRYPTO_PAYMENTS_ENABLED` | Feature flags (default off) |

## Admin access

Staff sign in to `/admin` with an email and password. The default is built in; set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment to replace it (the password is stored only as a scrypt hash). A successful sign-in issues an 8-hour staff session, sent to the API as the `x-admin-token` header or the `sv_admin` cookie. `ADMIN_TOKEN` remains available as a break-glass credential.

## Deployment

Three free tiers, each doing one job:

| Piece | Host | Notes |
| --- | --- | --- |
| Frontend (static SPA) + DNS/security | **Cloudflare** | DNS, TLS and edge security; builds `npm run build` → `dist/`; [`worker/index.js`](worker/index.js) serves the assets and proxies `/api/*` to the backend |
| Backend (Node API, `/api/*` only) | **Render** | Uses `render.yaml`; `npm ci` then `npm start` on `$PORT`. Serves no frontend (`SERVE_STATIC=false`) |
| Database | **Neon** (Postgres) | Set `DATABASE_URL` so data survives restarts and redeploys |

1. **Database → Neon.** Create a project and copy the **pooled** connection string (the host containing `-pooler`).
2. **Backend → Render.** Create a Web Service from this repo (or apply the included `render.yaml` blueprint). Build command `npm ci`, start command `npm start`, health check `/api/health`. Set `DATABASE_URL` to the Neon string, keep `SERVE_STATIC=false` (API only — Cloudflare serves the frontend), plus `SESSION_SECRET` and, if you want to override the built-in staff login, `ADMIN_EMAIL` / `ADMIN_PASSWORD`. The store creates its table automatically on first boot.
3. **Frontend → Cloudflare.** Import the repo, set the build command to `npm run build` and the deploy command to `npx wrangler deploy`, then add a variable `BACKEND_URL` = your Render URL (e.g. `https://saudvex.onrender.com`). Redeploy.

The Worker is described by [`wrangler.jsonc`](wrangler.jsonc): it serves `dist/` as static assets, falls back to `index.html` for client-side routes (`not_found_handling: single-page-application`, so no `_redirects` file is needed), and runs the Worker first for `/api/*` so those calls reach the backend.

Because the browser only ever talks to the Cloudflare origin, the session cookie keeps working — no CORS. Cloudflare cannot proxy to an external domain via `_redirects`, which is exactly why the request is forwarded by the Worker instead.

Without `DATABASE_URL` the backend falls back to the encrypted local file (fine locally, but ephemeral on most hosts).

## License

Proprietary — all rights reserved.
