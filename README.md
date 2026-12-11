# Saudvex

A bilingual (Arabic / English) precious-metals marketplace for physical gold & silver bullion — a **Vite 6 + React 19** storefront backed by a dependency-free **Node.js** API.

## Highlights

- **Storefront** — live spot prices, product catalogue, a buy/sell calculator, cart & checkout, order tracking and a full customer account area (vault, orders, tax statements, verification, notifications).
- **Admin portal** — dashboard, orders, inventory, products, pricing, customers, KYC verification, payments, promotions, tax, support inbox, staff, audit logs and settings, all under `/admin`.
- **Support** — an in-app customer ↔ admin chat plus a public Contact form that opens a ticket directly in the admin inbox.
- **Bilingual & RTL** — complete Arabic / English localisation with right-to-left layout support.
- **Self-contained backend** — no database server required; state is persisted to an encrypted local data file.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Vite 6, React 19, React Router 7 |
| Backend | Node.js (>= 20), built-in `http` module — no framework |
| Data | Encrypted JSON store (`lib/store.js`) |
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
| `DATA_DIR` | Directory for the encrypted data store |
| `SESSION_SECRET` | Session signing secret |
| `ADMIN_TOKEN` | Token protecting the admin API |
| `GOLD_API_KEY` / `GOLD_API_URL` / `SILVER_API_URL` | Live spot feed (falls back to an indicative feed when unset) |
| `SELL_WORKFLOW_ENABLED`, `IDENTITY_PROVIDER_ENABLED`, `CRYPTO_PAYMENTS_ENABLED` | Feature flags (default off) |

## Admin access

The admin API is protected by the `x-admin-token` header (default `saudvex-admin` — change it via `ADMIN_TOKEN`). The admin UI is served at `/admin`.

## Deployment

A `render.yaml` blueprint is included for one-click deployment to Render. The app also runs on any Node.js host — set the environment variables above in the host's dashboard.

## License

Proprietary — all rights reserved.
