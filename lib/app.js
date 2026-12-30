// Saudvex API application handler (shared by the storefront API and admin portal).

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sendJson, sendError, readBody, parseCookies, setCookie, clearCookie, clientIp } from './http.js';
import { store, hashPassword, verifyPassword } from './store.js';
import { getSpot, startSpotFeed } from './spot.js';
import { buildQuote, buildVaultHolding, listProducts, productView, spotFor, FEES, round2 } from './rules.js';
import { taxStatement, taxStatementSummary, taxYearsForUser, taxStatementPdf, allTaxStatements, COST_BASIS_METHOD } from './tax.js';
import { PRODUCTS, BUSINESS, productById } from '../data/catalog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const SESSION_COOKIE = 'sv_sid';
const sessions = new Map(); // sid -> { userId, role, createdAt, lastSeen }
const throttles = new Map(); // key -> { count, resetAt }

const FLAGS = {
  sellWorkflow: () => process.env.SELL_WORKFLOW_ENABLED === 'true',
  identityProvider: () => process.env.IDENTITY_PROVIDER_ENABLED === 'true',
  cryptoPayments: () => process.env.CRYPTO_PAYMENTS_ENABLED === 'true',
};

// Deposit window shown to the customer before an address expires.
const CRYPTO_WINDOW_MS = 5 * 60 * 1000;
// One receiving address per coin. USDT settles on TRC20 and TRX on the TRON
// network, so they share the same TRON address. Override any address with the
// matching CRYPTO_WALLET_* environment variable in production.
const CRYPTO_COINS = [
  {
    id: 'BTC',
    label: 'Bitcoin',
    network: 'Bitcoin',
    symbol: 'BTC',
    explorer: 'https://mempool.space/tx/',
    address: process.env.CRYPTO_WALLET_BTC || '15RsgmaFM74gDTpXtx1GvtJvCgGWsp2f76',
  },
  {
    id: 'USDT',
    label: 'Tether USD',
    network: 'TRC20',
    symbol: 'USDT',
    explorer: 'https://tronscan.org/#/transaction/',
    address: process.env.CRYPTO_WALLET_USDT || 'TKT5JSenfCMAAeu9ezhvqeAGievbWBfHqG',
  },
  {
    id: 'USDC',
    label: 'USD Coin',
    network: 'ERC20',
    symbol: 'USDC',
    explorer: 'https://etherscan.io/tx/',
    address: process.env.CRYPTO_WALLET_USDC || '0x07e1837af933c566bd1f5d228b47b4cbced4cd57',
  },
  {
    id: 'TRX',
    label: 'TRON',
    network: 'TRON',
    symbol: 'TRX',
    explorer: 'https://tronscan.org/#/transaction/',
    address: process.env.CRYPTO_WALLET_TRX || 'TKT5JSenfCMAAeu9ezhvqeAGievbWBfHqG',
  },
];

function cryptoCoin(id) {
  const key = String(id || '').toUpperCase();
  return CRYPTO_COINS.find((c) => c.id === key) || null;
}

// Stock each product starts with; the admin can raise or lower it per SKU.
const DEFAULT_STOCK = 2500;
// Below this many units a SKU is flagged as low stock.
const LOW_STOCK_THRESHOLD = 500;

// Stock levels and admin pricing overrides are held in the persisted store, so
// an admin edit survives a restart or redeploy. They used to live in
// module-level Maps that silently reset to their defaults on every boot.
function stockFor(productId) {
  const stored = store.state.inventory?.[productId];
  return Number.isFinite(stored) ? stored : DEFAULT_STOCK;
}

function setStock(productId, units) {
  const state = store.state;
  state.inventory = { ...(state.inventory || {}), [productId]: units };
  store.save();
}

function overrideFor(productId) {
  return store.state.productOverrides?.[productId] || null;
}

function setOverride(productId, patch) {
  const state = store.state;
  const current = state.productOverrides?.[productId] || {};
  state.productOverrides = { ...(state.productOverrides || {}), [productId]: { ...current, ...patch } };
  store.save();
}

// ---- helpers ----
function throttle(key, limit, windowMs) {
  const now = Date.now();
  const rec = throttles.get(key);
  if (!rec || rec.resetAt < now) {
    throttles.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  rec.count += 1;
  return rec.count <= limit;
}

// A customer counts as verified when staff have approved both the identity and
// proof-of-address documents (or an external provider marked them verified).
function isUserVerified(u) {
  if (!u) return false;
  if (u.identityProviderVerified && u.verificationStatus === 'verified') return true;
  const kyc = u.kyc || {};
  return !!(kyc.identityComplete && kyc.addressComplete);
}

function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    country: u.country,
    locale: u.locale,
    createdAt: u.createdAt,
    identityProviderVerified: !!u.identityProviderVerified,
    verificationStatus: u.verificationStatus || 'unverified',
    kyc: u.kyc || { identityComplete: false, addressComplete: false },
    checkoutPreference: u.checkoutPreference || 'vault',
    savedAddress: u.savedAddress || null,
    balanceUsd: round2(u.balanceUsd || 0),
    notificationPrefs: u.notificationPrefs || { priceAlerts: true, orderUpdates: true, marketing: false },
  };
}

function currentUser(req) {
  const cookies = parseCookies(req);
  const sid = cookies[SESSION_COOKIE];
  if (!sid) return { user: null, session: null };
  const session = sessions.get(sid);
  if (!session) return { user: null, session: null };
  session.lastSeen = Date.now();
  return { user: store.findUserById(session.userId), session };
}

function createSession(res, user) {
  const sid = crypto.randomBytes(24).toString('hex');
  sessions.set(sid, { userId: user.id, role: 'customer', createdAt: Date.now(), lastSeen: Date.now() });
  setCookie(res, SESSION_COOKIE, sid, { maxAge: 60 * 60 * 24 * 7 });
}

function destroySession(req, res) {
  const cookies = parseCookies(req);
  const sid = cookies[SESSION_COOKIE];
  if (sid) sessions.delete(sid);
  clearCookie(res, SESSION_COOKIE);
}

// ---- staff (admin) authentication ----
// Sign-in is by email + password. Override the defaults with ADMIN_EMAIL /
// ADMIN_PASSWORD in the environment; ADMIN_PASSWORD is hashed here at startup.
const DEFAULT_ADMIN_EMAIL = 'lasisfantasen@hotmail.com';
// scrypt hash of the default password (the plaintext is deliberately not stored).
const DEFAULT_ADMIN_PASSWORD_HASH =
  'scrypt$10d6f38ec1087713f9e9c37697850fd9$5d39a808e92579a9fd023e1a1bfb224c735e5cc705eee628f3739422a1af94d9df83758fb32867a22059faf40391a5bd11ef7eb012e9c21b6b847eb1304837cb';

const adminEmail = () => (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
const adminPasswordHash = process.env.ADMIN_PASSWORD
  ? hashPassword(process.env.ADMIN_PASSWORD)
  : DEFAULT_ADMIN_PASSWORD_HASH;

// Signed-in staff sessions, keyed by the opaque id handed to the client.
const adminSessions = new Map(); // sid -> { email, createdAt }
const ADMIN_SESSION_TTL = 60 * 60 * 8 * 1000;

function adminCredentialsOk(email, password) {
  const emailMatches = String(email || '').trim().toLowerCase() === adminEmail();
  return emailMatches && verifyPassword(password, adminPasswordHash);
}

function isAdmin(req) {
  const token = req.headers['x-admin-token'] || parseCookies(req).sv_admin;
  if (!token) return false;
  const session = adminSessions.get(token);
  if (session) {
    if (Date.now() - session.createdAt > ADMIN_SESSION_TTL) {
      adminSessions.delete(token);
      return false;
    }
    return true;
  }
  // Break-glass credential for out-of-band recovery.
  return token === (process.env.ADMIN_TOKEN || 'saudvex-admin');
}

function requireAdmin(req, res) {
  if (!isAdmin(req)) {
    sendError(res, 401, 'unauthorized', 'Staff sign-in required.');
    return false;
  }
  return true;
}

// Guard for the routes that persist a customer. When DATABASE_URL is set but
// PostgreSQL is unreachable, the store silently degrades to an ephemeral file
// that is wiped on the next deploy — a signup would return 201 and then vanish.
// Refuse the write with an explicit 503 instead, so the failure is obvious to
// the customer and the operator rather than masquerading as success.
function requirePersistentStore(res) {
  if (store.transportInfo.degraded) {
    sendError(
      res,
      503,
      'store_unavailable',
      'Accounts are temporarily unavailable: the database is unreachable. Please try again shortly.',
    );
    return false;
  }
  return true;
}

function applyOverrides(product) {
  const o = overrideFor(product.id);
  const withUnits = { ...product, units: stockFor(product.id) };
  return o ? { ...withUnits, ...o } : withUnits;
}

function withOverrides(list) {
  return list.map((p) => applyOverrides(p));
}

// Country the visitor came from, as resolved by the edge. Cloudflare adds the
// `cf-ipcountry` header to every request (the Worker forwards it verbatim);
// other hosts use their own header. Returns an ISO alpha-2 code or null.
function visitCountry(req) {
  const h = req.headers || {};
  const raw = h['cf-ipcountry'] || h['x-vercel-ip-country'] || h['x-country-code'] || '';
  const code = String(raw).trim().toUpperCase();
  // 'XX'/'T1' are Cloudflare's "unknown" and Tor markers.
  return /^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'T1' ? code : null;
}

// ---- route table ----
const routes = [];
function route(method, pattern, handler, opts = {}) {
  const keys = [];
  const regex = new RegExp(
    '^' +
      pattern
        .split('/')
        .map((seg) => {
          if (seg.startsWith(':')) {
            keys.push(seg.slice(1));
            return '([^/]+)';
          }
          return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('/') +
      '/?$'
  );
  routes.push({ method, regex, keys, handler, opts });
}

// ---- public ----
route('GET', '/api/health', (req, res) => {
  sendJson(res, 200, {
    ok: true,
    service: 'saudvex-api',
    time: new Date().toISOString(),
    uptime: Math.round(process.uptime()),
    // Which store is live. `persistent: false` means records reset on redeploy.
    persistence: store.transportInfo,
    // False while signup/login writes are refused because the database is down.
    writable: !store.transportInfo.degraded,
    flags: {
      sellWorkflow: FLAGS.sellWorkflow(),
      identityProvider: FLAGS.identityProvider(),
      cryptoPayments: FLAGS.cryptoPayments(),
    },
  });
});

route('GET', '/api/prices', (req, res) => {
  const spot = getSpot();
  sendJson(res, 200, {
    ok: true,
    currency: BUSINESS.currency,
    source: spot.source,
    label: spot.label,
    disclaimer: 'Indicative spot reference — not an executable dealer quote.',
    updatedAt: spot.updatedAt,
    pollMs: Number(process.env.SPOT_POLL_MS || 5000),
    metals: spot.metals,
  });
});

route('GET', '/api/products', (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const metal = url.searchParams.get('metal');
  sendJson(res, 200, { ok: true, currency: BUSINESS.currency, products: withOverrides(listProducts({ metal })) });
});

// Public analytics beacon: records one website view. The visitor's country is
// taken from the edge header, never from the client, so it cannot be spoofed
// from the page. Lightly rate-limited so a burst of requests cannot flood the
// log — dropped views still return 200 so the client never sees an error.
route('POST', '/api/visit', async (req, res) => {
  if (!throttle('visit:' + clientIp(req), 40, 60_000)) return sendJson(res, 200, { ok: true, recorded: false });
  const body = await readBody(req).catch(() => ({}));
  store.recordVisit({ country: visitCountry(req), path: body.path });
  sendJson(res, 200, { ok: true, recorded: true });
});

// Deposit coins and their receiving addresses. USDT and TRX share the TRON
// address; the customer picks the coin, then is shown the matching address.
route('GET', '/api/crypto', (req, res) => {
  sendJson(res, 200, {
    ok: true,
    windowMs: CRYPTO_WINDOW_MS,
    coins: CRYPTO_COINS.filter((c) => c.address).map((c) => ({
      id: c.id,
      label: c.label,
      network: c.network,
      symbol: c.symbol,
      address: c.address,
    })),
  });
});

route('POST', '/api/quote', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('quote:' + ip, 60, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many quote requests.');
  const body = await readBody(req).catch(() => ({}));
  const quote = buildQuote({ items: body.items, method: body.method, vaultPlan: body.vaultPlan });
  if (!quote.ok) return sendError(res, 400, quote.code, quote.message);
  sendJson(res, 200, quote);
});

// ---- geo (city/state reference data + postal-code verification) ----
// City and state lists come from countriesnow.space and postal validation from
// zippopotam.us — all free, key-less public APIs. They are proxied here so the
// browser never calls a third party directly and results can be cached.
const ADDRESS_CACHE = new Map(); // countryCode -> { at, payload }
const ADDRESS_TTL_MS = 24 * 60 * 60 * 1000;

// zippopotam.us only covers these ISO-3166 alpha-2 countries. Anywhere else we
// report postal verification as unavailable rather than falsely "not found".
const POSTAL_COUNTRIES = new Set([
  'AD', 'AR', 'AS', 'AT', 'AU', 'BD', 'BE', 'BG', 'BR', 'CA', 'CH', 'CZ', 'DE',
  'DK', 'DO', 'ES', 'FI', 'FO', 'FR', 'GB', 'GF', 'GG', 'GL', 'GP', 'GT', 'GU',
  'GY', 'HR', 'HU', 'IM', 'IN', 'IS', 'IT', 'JE', 'JP', 'LI', 'LK', 'LT', 'LU',
  'MC', 'MD', 'MH', 'MK', 'MP', 'MQ', 'MX', 'MY', 'NL', 'NO', 'NZ', 'PH', 'PK',
  'PL', 'PM', 'PR', 'PT', 'RE', 'RU', 'SE', 'SI', 'SJ', 'SK', 'SM', 'TH', 'TR',
  'US', 'VA', 'VI', 'YT', 'ZA',
]);

function englishCountryName(code) {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, opts = {}, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Cities for a country, for the searchable city field. Pass ?state= to narrow
// the list to a single region (so the city list follows the region the customer
// picked). Cached for a day, per country and per country+state.
route('GET', '/api/geo/cities', async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const code = String(url.searchParams.get('country') || '').trim().toUpperCase();
  const state = String(url.searchParams.get('state') || '').trim();
  if (!/^[A-Z]{2}$/.test(code)) return sendError(res, 400, 'bad_country', 'A valid country code is required.');

  const key = state ? `${code}:${state.toLowerCase()}:cities` : `${code}:cities`;
  const postalAvailable = POSTAL_COUNTRIES.has(code);
  const cached = ADDRESS_CACHE.get(key);
  if (cached && Date.now() - cached.at < ADDRESS_TTL_MS) {
    return sendJson(res, 200, { ok: true, country: code, state, cities: cached.cities, postalAvailable });
  }
  const name = englishCountryName(code);
  if (!name) return sendError(res, 400, 'bad_country', 'Unknown country.');

  try {
    const upstream = await fetchWithTimeout(
      state
        ? 'https://countriesnow.space/api/v0.1/countries/state/cities'
        : 'https://countriesnow.space/api/v0.1/countries/cities',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state ? { country: name, state } : { country: name }),
      },
    );
    // An unknown state comes back as a non-JSON error page, so a failed parse
    // simply yields an empty list rather than an exception.
    const data = await upstream.json().catch(() => null);
    const cities = Array.isArray(data?.data) ? data.data.filter((c) => typeof c === 'string' && c.trim()) : [];
    ADDRESS_CACHE.set(key, { at: Date.now(), cities });
    sendJson(res, 200, { ok: true, country: code, state, cities, postalAvailable });
  } catch {
    sendError(res, 502, 'upstream_error', 'City lookup is temporarily unavailable.');
  }
});

// All states/regions for a country. Used to populate the region field and — for
// countries the postal provider does not cover — as the fallback address
// verification signal. Cached for a day, like the city list.
route('GET', '/api/geo/states', async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const code = String(url.searchParams.get('country') || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return sendError(res, 400, 'bad_country', 'A valid country code is required.');

  const key = code + ':states';
  const postalAvailable = POSTAL_COUNTRIES.has(code);
  const cached = ADDRESS_CACHE.get(key);
  if (cached && Date.now() - cached.at < ADDRESS_TTL_MS) {
    return sendJson(res, 200, { ok: true, country: code, states: cached.states, postalAvailable });
  }
  const name = englishCountryName(code);
  if (!name) return sendError(res, 400, 'bad_country', 'Unknown country.');

  try {
    const upstream = await fetchWithTimeout('https://countriesnow.space/api/v0.1/countries/states', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ country: name }),
    });
    const data = await upstream.json().catch(() => null);
    const raw = data?.data?.states;
    const states = Array.isArray(raw)
      ? raw
          .map((s) => ({ name: String(s?.name || '').trim(), code: String(s?.state_code || '').trim() }))
          .filter((s) => s.name)
      : [];
    ADDRESS_CACHE.set(key, { at: Date.now(), states });
    sendJson(res, 200, { ok: true, country: code, states, postalAvailable });
  } catch {
    sendError(res, 502, 'upstream_error', 'State lookup is temporarily unavailable.');
  }
});

// Validate a postal code against the selected country. Returns
// `available: false` for countries the provider does not cover, `valid: false`
// when the code is unknown, and the matching places when it is valid.
route('GET', '/api/geo/postal', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('geo:' + ip, 90, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many lookups.');
  const url = new URL(req.url, 'http://localhost');
  const code = String(url.searchParams.get('country') || '').trim().toUpperCase();
  const postal = String(url.searchParams.get('postal') || '').trim();
  if (!/^[A-Z]{2}$/.test(code)) return sendError(res, 400, 'bad_country', 'A valid country code is required.');
  if (!postal) return sendError(res, 400, 'bad_postal', 'A postal code is required.');

  if (!POSTAL_COUNTRIES.has(code)) {
    return sendJson(res, 200, { ok: true, country: code, available: false, valid: null, places: [] });
  }
  try {
    const upstream = await fetchWithTimeout(`https://api.zippopotam.us/${code.toLowerCase()}/${encodeURIComponent(postal.toUpperCase())}`);
    if (upstream.status === 404) {
      return sendJson(res, 200, { ok: true, country: code, available: true, valid: false, places: [] });
    }
    if (!upstream.ok) {
      return sendJson(res, 200, { ok: true, country: code, available: true, valid: null, places: [] });
    }
    const data = await upstream.json().catch(() => null);
    const places = Array.isArray(data?.places)
      ? data.places.map((p) => ({ name: p['place name'], state: p.state })).filter((p) => p.name)
      : [];
    sendJson(res, 200, { ok: true, country: code, available: true, valid: places.length > 0, places });
  } catch {
    // Network hiccup upstream: report "unverified" rather than a false negative.
    sendJson(res, 200, { ok: true, country: code, available: true, valid: null, places: [] });
  }
});

// ---- auth ----
route('POST', '/api/auth/signup', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('signup:' + ip, 10, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many attempts.');
  if (!requirePersistentStore(res)) return;
  const body = await readBody(req).catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = String(body.fullName || '').trim();
  if (!/.+@.+\..+/.test(email)) return sendError(res, 400, 'invalid_email', 'A valid email is required.');
  if (password.length < 8) return sendError(res, 400, 'weak_password', 'Password must be at least 8 characters.');
  if (store.findUserByEmail(email)) return sendError(res, 409, 'email_taken', 'An account already exists for this email.');

  const user = store.addUser({
    id: store.nextId('usr'),
    email,
    fullName: fullName || email.split('@')[0],
    phone: '',
    country: body.country || 'SA',
    locale: body.locale || 'ar-SA',
    passwordHash: hashPassword(password),
    identityProviderVerified: false,
    verificationStatus: 'unverified',
    kyc: { identityComplete: false, addressComplete: false },
    checkoutPreference: 'vault',
    savedAddress: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  store.audit({ type: 'auth.signup', actor: user.id, email });
  createSession(res, user);
  sendJson(res, 201, { ok: true, user: publicUser(user) });
});

route('POST', '/api/auth/login', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('login:' + ip, 15, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many attempts.');
  if (!requirePersistentStore(res)) return;
  const body = await readBody(req).catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const user = store.findUserByEmail(email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    store.audit({ type: 'auth.login.failed', email });
    return sendError(res, 401, 'invalid_credentials', 'Email or password is incorrect.');
  }
  createSession(res, user);
  store.audit({ type: 'auth.login', actor: user.id, email });
  sendJson(res, 200, { ok: true, user: publicUser(user) });
});

route('POST', '/api/auth/logout', (req, res) => {
  const { user } = currentUser(req);
  if (user) store.audit({ type: 'auth.logout', actor: user.id });
  destroySession(req, res);
  sendJson(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => {
  const { user } = currentUser(req);
  sendJson(res, 200, { ok: true, user: publicUser(user) });
});

// ---- account ----
function requireUser(req, res) {
  const { user } = currentUser(req);
  if (!user) {
    sendError(res, 401, 'unauthorized', 'Sign in required.');
    return null;
  }
  return user;
}

// Rolling summary of a customer's vault holdings for the Overview card.
function vaultSummary(holdings) {
  if (!holdings.length) {
    return { active: 0, totalValue: 0, principal: 0, roiAccrued: 0, roiPct: 0, nearest: null };
  }
  const totalValue = round2(holdings.reduce((s, h) => s + h.totalValue, 0));
  const principal = round2(holdings.reduce((s, h) => s + h.principal, 0));
  const roiAccrued = round2(holdings.reduce((s, h) => s + h.roiAccrued, 0));
  const roiPct = principal > 0 ? round2((roiAccrued / principal) * 100) : 0;
  // The soonest-to-unlock holding drives the Overview countdown.
  const nearest = holdings.slice().sort((a, b) => new Date(a.unlockAt) - new Date(b.unlockAt))[0];
  return { active: holdings.length, totalValue, principal, roiAccrued, roiPct, nearest };
}

route('GET', '/api/account/dashboard', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const orders = store.ordersForUser(user.id);
  const paid = orders.filter((o) => o.status === 'paid');
  const totalSpend = round2(paid.reduce((s, o) => s + o.total, 0));
  const spot = getSpot();
  const vaultHoldings = orders.map(buildVaultHolding).filter(Boolean);
  sendJson(res, 200, {
    ok: true,
    user: publicUser(user),
    stats: {
      totalOrders: orders.length,
      openOrders: orders.filter((o) => ['pending', 'awaiting_payment', 'paid'].includes(o.status)).length,
      totalSpendUsd: totalSpend,
      holdingsGrams: round2(paid.reduce((s, o) => s + o.totalWeightG, 0)),
    },
    market: { gold: spot.metals.XAU, silver: spot.metals.XAG, updatedAt: spot.updatedAt },
    vault: vaultSummary(vaultHoldings),
    recentOrders: orders.slice(-5).reverse().map(orderView),
    verification: {
      identityProviderVerified: !!user.identityProviderVerified,
      verificationStatus: user.verificationStatus || 'unverified',
      kyc: user.kyc,
    },
  });
});

function orderView(o) {
  if (!o) return null;
  return {
    id: o.id,
    createdAt: o.createdAt,
    status: o.status,
    paymentStatus: o.paymentStatus,
    method: o.method,
    paymentMethod: o.paymentMethod,
    currency: o.currency,
    subtotal: o.subtotal,
    fees: o.fees,
    taxEstimate: o.taxEstimate,
    total: o.total,
    totalWeightG: o.totalWeightG,
    items: o.items,
    custody: o.custody,
    vaultPlan: o.vaultPlan || null,
    approverRole: o.approverRole || (o.custody === 'delivery' ? 'logistics_approver' : 'custody_approver'),
    approver: o.approver || null,
    approvedAt: o.approvedAt || null,
    address: o.address,
    crypto: o.crypto || null,
    fulfillment: o.fulfillment || { stage: 'not_started', tracking: null },
    updatedAt: o.updatedAt,
  };
}

function ticketView(t) {
  if (!t) return null;
  return {
    id: t.id,
    userId: t.userId || null,
    email: t.email || null,
    name: t.name || null,
    subject: t.subject || 'Support request',
    status: t.status || 'open',
    priority: t.priority || 'Normal',
    lastFrom: t.lastFrom || null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
    messages: Array.isArray(t.messages) ? t.messages : [],
  };
}

route('GET', '/api/account/orders', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  sendJson(res, 200, { ok: true, orders: store.ordersForUser(user.id).slice().reverse().map(orderView) });
});

// A customer's live vault holdings — one entry per approved (paid) vault order.
// Values refresh against live spot and the plan's accruing ROI on every request.
route('GET', '/api/account/vault', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const holdings = store
    .ordersForUser(user.id)
    .map(buildVaultHolding)
    .filter(Boolean)
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  sendJson(res, 200, {
    ok: true,
    currency: BUSINESS.currency,
    balance: round2(user.balanceUsd || 0),
    buybackAdjustment: BUSINESS.buybackAdjustment,
    summary: vaultSummary(holdings),
    holdings,
  });
});

// Settle one unlocked vault metal into the spendable USD balance. `mode: 'sell'`
// credits the buyback value (spot less the buyback adjustment); `mode:
// 'convert'` credits the full live value plus the returns accrued so far. Only
// vault custody that has reached its unlock date can be settled — delivery
// orders never appear as holdings and are rejected here.
route('POST', '/api/account/vault/:id/liquidate', async (req, res, params) => {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readBody(req).catch(() => ({}));
  const metal = String(body.metal || '').toLowerCase();
  const mode = String(body.mode || '').toLowerCase();
  if (!['gold', 'silver'].includes(metal)) return sendError(res, 400, 'invalid_metal', 'Choose gold or silver.');
  if (!['sell', 'convert'].includes(mode)) return sendError(res, 400, 'invalid_mode', 'Unknown action.');

  const order = store.findOrderById(params.id);
  if (!order || order.userId !== user.id) return sendError(res, 404, 'not_found', 'Holding not found.');
  if ((order.custody || order.method) !== 'vault') {
    return sendError(res, 403, 'not_vault', 'Only vault holdings can be sold or converted.');
  }

  const holding = buildVaultHolding(order);
  if (!holding) return sendError(res, 409, 'not_active', 'This holding is not active.');
  if (!holding.unlocked) {
    return sendError(res, 403, 'locked', 'This holding is still locked. It can be settled once it unlocks.');
  }
  const mv = holding.metals[metal];
  if (!mv || !(mv.weightG > 0)) return sendError(res, 404, 'no_metal', 'There is no metal of that type left in this holding.');

  const payout = round2(mode === 'sell' ? mv.sellValue : mv.convertValue);
  if (!(payout > 0)) return sendError(res, 400, 'nothing_to_settle', 'Nothing to settle.');

  const at = new Date().toISOString();
  const liquidations = { ...(order.vaultLiquidations || {}) };
  liquidations[metal] = { at, mode, usd: payout, weightG: mv.weightG };
  store.updateOrder(order.id, { vaultLiquidations: liquidations });
  const balance = store.adjustBalance(user.id, payout);
  store.audit({ type: 'vault.liquidate', actor: user.id, orderId: order.id, metal, mode, usd: payout });
  notify(user.id, 'vault.liquidated', { orderId: order.id, metal, mode, usd: payout, balance });
  sendJson(res, 200, { ok: true, orderId: order.id, metal, mode, usd: payout, balance });
});

// ---- tax statements (customer) ----
route('GET', '/api/account/tax', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const years = taxYearsForUser(user.id);
  sendJson(res, 200, {
    ok: true,
    currency: BUSINESS.currency,
    method: COST_BASIS_METHOD,
    years,
    summaries: years.map((y) => taxStatementSummary(user.id, y)),
    documents: store
      .taxDocumentsForUser(user.id)
      .filter((d) => d.status === 'published')
      .map((d) => ({ id: d.id, year: d.year, formType: d.formType, title: d.title, note: d.note || '', publishedAt: d.publishedAt || null })),
  });
});

route('GET', '/api/account/tax/:year', (req, res, params) => {
  const user = requireUser(req, res);
  if (!user) return;
  const year = Number(params.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    return sendError(res, 400, 'bad_year', 'A valid tax year is required.');
  }
  // Access control: a customer may only read statements built from their own
  // records. Everything is scoped by the authenticated user id.
  const statement = taxStatement(user.id, year);
  store.audit({ type: 'tax.statement.view', actor: user.id, email: user.email, year, ip: clientIp(req) });
  sendJson(res, 200, { ok: true, statement });
});

route('GET', '/api/account/tax/:year/statement.pdf', (req, res, params) => {
  const user = requireUser(req, res);
  if (!user) return;
  const year = Number(params.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) {
    return sendError(res, 400, 'bad_year', 'A valid tax year is required.');
  }
  const statement = taxStatement(user.id, year);
  const pdf = taxStatementPdf(statement, user);
  store.audit({ type: 'tax.statement.download', actor: user.id, email: user.email, year, ip: clientIp(req) });
  res.writeHead(200, {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="saudvex-tax-statement-${year}.pdf"`,
    'Cache-Control': 'no-store',
    'Content-Length': pdf.length,
  });
  res.end(pdf);
});

route('GET', '/api/account/orders/:id/payment-status', (req, res, params) => {
  const user = requireUser(req, res);
  if (!user) return;
  const order = store.findOrderById(params.id);
  if (!order || order.userId !== user.id) return sendError(res, 404, 'not_found', 'Order not found.');
  sendJson(res, 200, {
    ok: true,
    orderId: order.id,
    paymentStatus: order.paymentStatus,
    status: order.status,
    confirmed: order.status === 'paid',
    updatedAt: order.updatedAt,
  });
});

route('PATCH', '/api/account/profile', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readBody(req).catch(() => ({}));
  const patch = {};
  for (const k of ['fullName', 'phone', 'country', 'locale', 'checkoutPreference']) {
    if (body[k] != null) patch[k] = body[k];
  }
  if (body.savedAddress !== undefined) patch.savedAddress = body.savedAddress;
  if (body.notificationPrefs !== undefined) patch.notificationPrefs = body.notificationPrefs;
  if (body.kyc !== undefined) patch.kyc = { ...user.kyc, ...body.kyc };
  const updated = store.updateUser(user.id, patch);
  store.audit({ type: 'account.profile.update', actor: user.id, fields: Object.keys(patch) });
  // Sensitive profile details changed — keep the customer informed.
  const sensitive = ['fullName', 'phone', 'country', 'email', 'savedAddress'].filter(
    (k) => patch[k] !== undefined
  );
  if (sensitive.length) notify(user.id, 'account.profile', { fields: sensitive });
  sendJson(res, 200, { ok: true, user: publicUser(updated) });
});

route('POST', '/api/account/password', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readBody(req).catch(() => ({}));
  if (!verifyPassword(body.currentPassword, user.passwordHash)) {
    return sendError(res, 400, 'invalid_password', 'Current password is incorrect.');
  }
  if (String(body.newPassword || '').length < 8) {
    return sendError(res, 400, 'weak_password', 'New password must be at least 8 characters.');
  }
  store.updateUser(user.id, { passwordHash: hashPassword(body.newPassword) });
  store.audit({ type: 'account.password.change', actor: user.id });
  notify(user.id, 'account.password', {});
  sendJson(res, 200, { ok: true });
});

route('GET', '/api/account/checkout-profile', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const trusted = isUserVerified(user);
  sendJson(res, 200, {
    ok: true,
    trusted,
    skipIdentity: trusted,
    verified: trusted,
    identityProviderVerified: !!user.identityProviderVerified,
    verificationStatus: user.verificationStatus || 'unverified',
    preference: user.checkoutPreference || 'vault',
    savedAddress: user.savedAddress || null,
    profile: publicUser(user),
  });
});

// ---- notifications (customer inbox) ----
// One helper records an activity notification for a customer. The client
// localises each item from its structured `type` + `data`, so no copy is stored.
function notify(userId, type, data = {}) {
  if (!userId) return null;
  return store.addNotification({
    id: store.nextId('ntf'),
    userId,
    type,
    data,
    read: false,
    at: new Date().toISOString(),
  });
}

// Guarantees one gold & silver news digest per customer per day, built from the
// live indicative feed, whenever they have marketing messages enabled.
function ensureDailyNews(user) {
  const prefs = user.notificationPrefs || {};
  if (!prefs.marketing) return;
  const today = new Date().toISOString().slice(0, 10);
  const seen = store
    .notificationsForUser(user.id)
    .some((n) => n.type === 'news.daily' && n.data && n.data.date === today);
  if (seen) return;
  const metals = getSpot().metals || {};
  const gold = metals.XAU;
  const silver = metals.XAG;
  if (!gold && !silver) return;
  notify(user.id, 'news.daily', {
    date: today,
    gold: gold ? { price: gold.price, changePct: gold.changePct } : null,
    silver: silver ? { price: silver.price, changePct: silver.changePct } : null,
  });
}

route('GET', '/api/account/notifications', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  ensureDailyNews(user);
  const items = store
    .notificationsForUser(user.id)
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 40);
  sendJson(res, 200, {
    ok: true,
    unread: items.filter((n) => !n.read).length,
    notifications: items,
  });
});

route('POST', '/api/account/notifications/read', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const changed = store.markNotificationsRead(user.id);
  sendJson(res, 200, { ok: true, changed });
});

// ---- verification (KYC) ----
// Customer-submitted identity documents, reviewed by staff. Files are stored as
// data URLs inside the encrypted local store; production deployments may offload
// media to a licensed identity provider (see roadmap P2).
const KYC_STEPS = ['identity', 'address', 'liveness'];
const KYC_REQUIRED_FILES = { identity: ['front', 'back'], address: ['document'], liveness: ['selfie'] };
// Steps where the customer types their details before uploading, so staff can
// check the document against them.
const KYC_DETAIL_FIELDS = {
  address: ['fullName', 'line1', 'city', 'postalCode', 'country'],
};

function sanitizeDetails(step, raw) {
  const fields = KYC_DETAIL_FIELDS[step];
  if (!fields) return null;
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const f of fields) out[f] = String(src[f] || '').trim().slice(0, 200);
  return out;
}

function verificationView(v) {
  if (!v) return null;
  const user = store.findUserById(v.userId);
  return {
    id: v.id,
    userId: v.userId,
    email: v.email || (user && user.email) || null,
    name: v.name || (user && (user.fullName || user.email)) || null,
    step: v.step,
    status: v.status,
    files: v.files || {},
    details: v.details || null,
    note: v.note || '',
    submittedAt: v.submittedAt,
    reviewedAt: v.reviewedAt || null,
  };
}

route('GET', '/api/account/verification', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const byStep = { identity: null, address: null, liveness: null };
  for (const s of store.verificationsForUser(user.id)) byStep[s.step] = verificationView(s);
  sendJson(res, 200, { ok: true, submissions: byStep });
});

// Final submission — records that the customer submitted for review. Registered
// before the "/:step" route so "submit" is matched here first.
route('POST', '/api/account/verification/submit', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const uploaded = new Set(store.verificationsForUser(user.id).map((v) => v.step));
  const missing = ['identity', 'address'].filter((s) => !uploaded.has(s));
  if (missing.length) {
    return sendError(res, 400, 'requirements_incomplete', 'Upload your identity and proof of address before submitting.');
  }
  const updated = store.updateUser(user.id, {
    kyc: { ...(user.kyc || {}), finalSubmitted: true, finalSubmittedAt: new Date().toISOString() },
  });
  store.audit({ type: 'kyc.final_submit', actor: user.id });
  sendJson(res, 200, { ok: true, user: publicUser(updated) });
});

route('POST', '/api/account/verification/:step', async (req, res, params) => {
  const user = requireUser(req, res);
  if (!user) return;
  const step = params.step;
  if (!KYC_STEPS.includes(step)) return sendError(res, 400, 'invalid_step', 'Unknown verification step.');

  let body;
  try {
    // Documents are sent as base64 data URLs; allow a generous body limit.
    body = await readBody(req, 20 * 1024 * 1024);
  } catch (err) {
    const tooLarge = err.message === 'payload_too_large';
    return sendError(res, tooLarge ? 413 : 400, err.message, tooLarge ? 'Upload exceeds the maximum size.' : 'Upload could not be read.');
  }

  const incoming = body.files && typeof body.files === 'object' ? body.files : {};
  const files = {};
  for (const [key, val] of Object.entries(incoming)) {
    if (typeof val === 'string' && /^data:image\/(png|jpe?g|webp);base64,/.test(val)) files[key] = val;
  }
  // An approved step is locked. Staff signed off on exactly these documents, so
  // the customer can no longer replace them — only a rejection re-opens a step.
  const existing = store.verificationsForUser(user.id).find((v) => v.step === step);
  if (existing && existing.status === 'approved') {
    return sendError(res, 409, 'already_approved', 'This step is already approved and can no longer be replaced.');
  }

  const missing = (KYC_REQUIRED_FILES[step] || []).filter((k) => !files[k]);
  if (missing.length) return sendError(res, 400, 'missing_files', `Missing required file(s): ${missing.join(', ')}.`);

  // Steps that ask for typed details (e.g. proof of address) require all of them
  // so staff always have something to check the document against.
  const details = sanitizeDetails(step, body.details);
  if (details && KYC_DETAIL_FIELDS[step].some((f) => !details[f])) {
    return sendError(res, 400, 'missing_details', 'Enter your name and address before uploading.');
  }

  const now = new Date().toISOString();
  let record;
  if (existing) {
    record = store.updateVerification(existing.id, {
      status: 'pending', files, note: '', reviewedAt: null, submittedAt: now,
      name: body.name || existing.name || user.email,
      details: details || existing.details || null,
    });
  } else {
    record = store.addVerification({
      id: store.nextId('KYC'),
      userId: user.id,
      email: user.email,
      name: body.name || user.fullName || user.email,
      step,
      status: 'pending',
      files,
      details: details || null,
      note: '',
      submittedAt: now,
      reviewedAt: null,
    });
  }
  store.audit({ type: 'kyc.submit', actor: user.id, step, verificationId: record.id });
  sendJson(res, 201, { ok: true, submission: verificationView(record) });
});

// ---- support (customer side) ----
// A customer can keep up to MAX_ACTIVE_TICKETS conversations open at once.
// Reading never creates a ticket; one appears the moment the customer sends a
// line. A resolved ticket is closed out, so the next message starts a fresh
// conversation instead of reviving it.
const MAX_ACTIVE_TICKETS = 2;

// Automatic acknowledgement posted right after a customer opens a ticket.
// Deliberately unsigned — it is a system note, not a staff reply.
const WELCOME_MESSAGE = [
  'Hello! 👋',
  '',
  'Thank you for your message. We have successfully received your inquiry.',
  '',
  'Our SAUDVEX Support Team will review your message and get back to you as soon as possible.',
  '',
  'We appreciate your patience and thank you for choosing SAUDVEX.',
].join('\n');

function activeTicketsFor(userId) {
  return store.ticketsForUser(userId).filter((t) => t.status !== 'resolved');
}

function ticketsView(userId) {
  return store
    .ticketsForUser(userId)
    .slice()
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
    .map(ticketView);
}

route('GET', '/api/account/support', (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  sendJson(res, 200, {
    ok: true,
    tickets: ticketsView(user.id),
    canOpenNew: activeTicketsFor(user.id).length < MAX_ACTIVE_TICKETS,
    maxActive: MAX_ACTIVE_TICKETS,
  });
});

route('POST', '/api/account/support/messages', async (req, res) => {
  const user = requireUser(req, res);
  if (!user) return;
  const body = await readBody(req).catch(() => ({}));
  const text = String(body.body || '').trim().slice(0, 4000);
  if (!text) return sendError(res, 400, 'empty_message', 'Enter a message.');
  const now = new Date().toISOString();

  // Reply to an existing, still-open ticket.
  if (body.ticketId) {
    const ticket = store.findTicketById(String(body.ticketId));
    if (!ticket || ticket.userId !== user.id) return sendError(res, 404, 'not_found', 'Ticket not found.');
    if (ticket.status === 'resolved') {
      return sendError(res, 409, 'ticket_resolved', 'That issue is resolved — start a new ticket instead.');
    }
    store.addTicketMessage(ticket.id, { id: store.nextId('msg'), from: 'customer', body: text, at: now });
    // Any customer reply reopens the ticket for the support team.
    const updated = store.updateTicket(ticket.id, { status: 'open' });
    store.audit({ type: 'support.message', actor: user.id, ticketId: ticket.id, from: 'customer' });
    return sendJson(res, 201, {
      ok: true,
      ticket: ticketView(updated),
      canOpenNew: activeTicketsFor(user.id).length < MAX_ACTIVE_TICKETS,
    });
  }

  // Open a new ticket (capped at MAX_ACTIVE_TICKETS open at a time).
  if (activeTicketsFor(user.id).length >= MAX_ACTIVE_TICKETS) {
    return sendError(
      res,
      409,
      'too_many_tickets',
      `You can have up to ${MAX_ACTIVE_TICKETS} open tickets at a time. Resolve one first.`,
      { maxActive: MAX_ACTIVE_TICKETS }
    );
  }
  const ticket = store.addTicket({
    id: store.nextId('TKT'),
    userId: user.id,
    email: user.email,
    name: user.fullName || user.email,
    subject: String(body.subject || '').trim().slice(0, 120) || text.slice(0, 60),
    status: 'open',
    priority: 'Normal',
    lastFrom: 'customer',
    messages: [],
    createdAt: now,
    updatedAt: now,
  });
  store.addTicketMessage(ticket.id, { id: store.nextId('msg'), from: 'customer', body: text, at: now });
  // Automatic acknowledgement as a system note (never counted as an unread
  // staff reply).
  store.addTicketMessage(ticket.id, { id: store.nextId('msg'), from: 'system', body: WELCOME_MESSAGE, at: now });
  const created = store.updateTicket(ticket.id, { lastFrom: 'customer' });
  store.audit({ type: 'support.ticket.open', actor: user.id, ticketId: ticket.id });
  sendJson(res, 201, {
    ok: true,
    ticket: ticketView(created),
    canOpenNew: activeTicketsFor(user.id).length < MAX_ACTIVE_TICKETS,
  });
});

// ---- contact (public storefront form -> admin support inbox) ----
// Visitors can message the team without an account. The submission opens a
// ticket in the same inbox the admin reads at GET /api/admin/support.
const CONTACT_TOPICS = {
  general: 'General enquiry',
  orders: 'Orders & payment',
  custody: 'Custody & delivery',
  sell: 'Selling & buyback',
  verification: 'Verification & identity',
};

route('POST', '/api/contact', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('contact:' + ip, 10, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many messages. Please try again shortly.');
  const body = await readBody(req).catch(() => ({}));
  const name = String(body.name || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().slice(0, 160);
  const message = String(body.message || '').trim().slice(0, 4000);
  const topic = CONTACT_TOPICS[String(body.topic || '')] ? String(body.topic) : 'general';
  if (!name || !email || !message) {
    return sendError(res, 400, 'missing_fields', 'Name, email and message are required.');
  }
  const now = new Date().toISOString();
  const ticket = store.addTicket({
    id: store.nextId('TKT'),
    userId: null,
    email,
    name,
    subject: CONTACT_TOPICS[topic],
    status: 'open',
    priority: 'Normal',
    lastFrom: 'customer',
    messages: [],
    createdAt: now,
    updatedAt: now,
  });
  store.addTicketMessage(ticket.id, { id: store.nextId('msg'), from: 'customer', body: message, at: now });
  store.audit({ type: 'support.ticket.open', actor: 'guest', ticketId: ticket.id, via: 'contact' });
  sendJson(res, 201, { ok: true, ticket: ticketView(ticket) });
});

// ---- orders ----
route('POST', '/api/orders', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('order:' + ip, 20, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many attempts.');
  const body = await readBody(req).catch(() => ({}));
  const { user } = currentUser(req);

  // Customers must be signed in and verified (identity + proof of address
  // approved) before any order — and therefore any payment — can be placed.
  if (!user) return sendError(res, 401, 'auth_required', 'Sign in to place an order.');
  if (!isUserVerified(user)) {
    return sendError(res, 403, 'verification_required', 'Verify your identity and proof of address before placing an order.');
  }

  const quote = buildQuote({ items: body.items, method: body.method, vaultPlan: body.vaultPlan });
  if (!quote.ok) return sendError(res, 400, quote.code, quote.message);
  if (!quote.meetsMinimum) {
    return sendError(res, 400, 'below_minimum', `Order below the $${BUSINESS.minOrderUsd.toLocaleString()} minimum.`, {
      eligibleSubtotal: quote.eligibleSubtotal,
      shortfall: quote.shortfall,
    });
  }

  // Inventory availability check (server-side).
  for (const line of quote.lines) {
    if (stockFor(line.id) < line.qty) {
      return sendError(res, 409, 'insufficient_inventory', `Insufficient inventory for ${line.name.en}.`);
    }
  }

  const paymentMethod = ['card', 'crypto', 'bank_transfer'].includes(body.paymentMethod)
    ? body.paymentMethod
    : 'bank_transfer';

  // Crypto orders must name a supported coin and quote the on-chain transaction
  // hash so an admin can verify the deposit before crediting it.
  let cryptoDeposit = null;
  if (paymentMethod === 'crypto') {
    const coin = cryptoCoin(body.cryptoAsset);
    if (!coin) return sendError(res, 400, 'unsupported_crypto', 'Select a supported cryptocurrency.');
    const txHash = String(body.cryptoTxHash || '').trim();
    if (!txHash) return sendError(res, 400, 'missing_tx_hash', 'Enter the blockchain transaction ID for your deposit.');
    cryptoDeposit = {
      asset: coin.id,
      symbol: coin.symbol,
      network: coin.network,
      address: coin.address,
      explorer: coin.explorer,
      txHash,
      expiresAt: new Date(Date.now() + CRYPTO_WINDOW_MS).toISOString(),
      approval: 'pending',
    };
  }

  const order = {
    id: store.nextId('SVX'),
    userId: user ? user.id : null,
    email: body.email || (user && user.email) || null,
    currency: BUSINESS.currency,
    items: quote.lines,
    method: quote.method,
    paymentMethod,
    subtotal: quote.subtotal,
    fees: quote.fees,
    taxEstimate: quote.taxEstimate,
    total: quote.total,
    totalWeightG: round2(quote.lines.reduce((s, l) => s + l.weightG * l.qty, 0)),
    status: 'awaiting_payment',
    paymentStatus: paymentMethod === 'crypto' ? 'awaiting_admin_approval' : 'pending',
    custody: quote.method,
    // Vault and delivery are settled by different approvers.
    approverRole: quote.method === 'vault' ? 'custody_approver' : 'logistics_approver',
    approver: null,
    approvedAt: null,
    vaultPlan: quote.vaultStorage || null,
    address: body.address || null,
    identity: body.identity || null,
    quote: { eligibleSubtotal: quote.eligibleSubtotal, minimum: quote.minimum },
    crypto: cryptoDeposit,
    fulfillment: { stage: quote.method === 'delivery' ? 'processing' : 'not_started', tracking: null },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.addOrder(order);
  store.audit({ type: 'order.create', actor: user ? user.id : 'guest', orderId: order.id, total: order.total });
  notify(user.id, 'order.placed', { orderId: order.id, reference: order.id, total: order.total });
  sendJson(res, 201, { ok: true, order: orderView(order), note: 'Order created — inventory is reserved only after your payment is confirmed.' });
});

// ---- sell ----
route('POST', '/api/sell/quote', async (req, res) => {
  const body = await readBody(req).catch(() => ({}));
  const lines = [];
  const rawItems = Array.isArray(body.items) ? body.items : [];
  let eligible = 0;
  for (const it of rawItems) {
    const product = productById(it.id) || PRODUCTS.find((p) => p.slug === it.slug);
    if (!product) continue;
    const qty = Math.max(1, Math.floor(Number(it.qty) || 1));
    const spot = spotFor(product.metal);
    const perGram = spot.price / 31.1034768;
    const gross = perGram * product.weightG * qty;
    const net = gross * (1 - BUSINESS.buybackAdjustment);
    lines.push({
      id: product.id,
      slug: product.slug,
      metal: product.metal,
      name: product.name,
      qty,
      grossValue: round2(gross),
      netValue: round2(net),
    });
    eligible += net;
  }
  const total = round2(eligible);
  sendJson(res, 200, {
    ok: true,
    currency: BUSINESS.currency,
    adjustmentPct: BUSINESS.buybackAdjustment,
    minimum: BUSINESS.sellMinimumUsd,
    lines,
    total,
    meetsMinimum: total >= BUSINESS.sellMinimumUsd,
    note: 'Illustrative buyback estimate after a 5% adjustment. Not an executable offer.',
    enabled: FLAGS.sellWorkflow() && FLAGS.identityProvider(),
  });
});

route('POST', '/api/sell/orders', async (req, res) => {
  if (!FLAGS.sellWorkflow() || !FLAGS.identityProvider()) {
    return sendError(res, 403, 'sell_disabled', 'Sell-order creation is disabled by feature flag.');
  }
  const user = requireUser(req, res);
  if (!user) return;
  if (!(user.identityProviderVerified && user.verificationStatus === 'verified')) {
    return sendError(res, 403, 'not_verified', 'Provider-verified identity required for sell orders.');
  }
  const body = await readBody(req).catch(() => ({}));
  const order = store.addSellOrder({ id: store.nextId('SEL'), userId: user.id, items: body.items || [], status: 'submitted', createdAt: new Date().toISOString() });
  store.audit({ type: 'sell.order.create', actor: user.id, orderId: order.id });
  sendJson(res, 201, { ok: true, order });
});

// ---- admin ----
route('POST', '/api/admin/login', async (req, res) => {
  const ip = clientIp(req);
  if (!throttle('admin-login:' + ip, 10, 60_000)) return sendError(res, 429, 'rate_limited', 'Too many attempts.');
  const body = await readBody(req).catch(() => ({}));
  if (!adminCredentialsOk(body.email, String(body.password || ''))) {
    return sendError(res, 401, 'invalid_credentials', 'Email or password is incorrect.');
  }
  const sid = crypto.randomBytes(24).toString('hex');
  adminSessions.set(sid, { email: adminEmail(), createdAt: Date.now() });
  setCookie(res, 'sv_admin', sid, { maxAge: 60 * 60 * 8 });
  sendJson(res, 200, { ok: true, token: sid, email: adminEmail() });
});

route('POST', '/api/admin/logout', (req, res) => {
  const sid = parseCookies(req).sv_admin;
  if (sid) adminSessions.delete(sid);
  clearCookie(res, 'sv_admin');
  sendJson(res, 200, { ok: true });
});

route('GET', '/api/admin/summary', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const orders = store.state.orders;
  const paid = orders.filter((o) => o.status === 'paid');
  const spot = getSpot();
  sendJson(res, 200, {
    ok: true,
    stats: {
      orders: orders.length,
      paidOrders: paid.length,
      awaitingPayment: orders.filter((o) => o.status === 'awaiting_payment').length,
      revenueUsd: round2(paid.reduce((s, o) => s + o.total, 0)),
      customers: store.state.users.length,
      verifiedCustomers: store.state.users.filter((u) => u.verificationStatus === 'verified').length,
      products: PRODUCTS.length,
      lowStock: PRODUCTS.filter((p) => stockFor(p.id) < LOW_STOCK_THRESHOLD).length,
    },
    market: { gold: spot.metals.XAU, silver: spot.metals.XAG, source: spot.source, updatedAt: spot.updatedAt },
    recentOrders: orders.slice(-8).reverse().map(orderView),
    recentAudit: store.recentAudit(12),
    inventory: PRODUCTS.map((p) => ({ id: p.id, slug: p.slug, name: p.name, metal: p.metal, units: stockFor(p.id) })),
  });
});

route('GET', '/api/admin/orders', (req, res) => {
  if (!requireAdmin(req, res)) return;
  sendJson(res, 200, { ok: true, orders: store.state.orders.slice().reverse().map(orderView) });
});

// Datasets for the Reports console. Raw, per-event rows so the client can bucket
// them by any time range without extra round-trips. Orders carry userId/email so
// they can be linked back to customers for the active/inactive breakdown.
route('GET', '/api/admin/reports', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const spot = getSpot();
  sendJson(res, 200, {
    ok: true,
    generatedAt: new Date().toISOString(),
    currency: BUSINESS.currency,
    business: {
      deliveryFeeUsd: BUSINESS.deliveryFeeUsd,
      vaultFeeUsd: BUSINESS.vaultFeeUsd,
      taxRate: BUSINESS.taxRate,
      buybackAdjustment: BUSINESS.buybackAdjustment,
    },
    spot: { gold: spot.metals.XAU, silver: spot.metals.XAG, updatedAt: spot.updatedAt },
    orders: store.state.orders.map((o) => ({ ...orderView(o), userId: o.userId, email: o.email })),
    customers: store.state.users.map((u) => ({
      id: u.id,
      createdAt: u.createdAt,
      verificationStatus: u.verificationStatus || 'unverified',
    })),
    sellOrders: store.state.sellOrders.map((s) => ({
      id: s.id,
      userId: s.userId,
      status: s.status,
      createdAt: s.createdAt,
    })),
    // Website views for the analytics layer: timestamp + resolved country per
    // page view. Capped to the most recent 10k rows to keep the payload lean.
    visits: store.state.visits.slice(-10000).map((v) => ({
      at: v.at,
      country: v.country || null,
      path: v.path || '',
    })),
  });
});

// Admin view of every live vault holding across all customers, plus the queue of
// vault orders still awaiting custody approval.
route('GET', '/api/admin/vault', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const orders = store.state.orders;
  const holdings = orders
    .map(buildVaultHolding)
    .filter(Boolean)
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
    .map((h) => {
      const user = store.findUserById(h.userId);
      return { ...h, customerName: (user && (user.fullName || user.email)) || h.email || 'Guest' };
    });
  const pending = orders
    .filter((o) => (o.custody || o.method) === 'vault' && o.status !== 'paid')
    .slice()
    .reverse()
    .map(orderView);
  const totalValue = round2(holdings.reduce((s, h) => s + h.totalValue, 0));
  const totalPrincipal = round2(holdings.reduce((s, h) => s + h.principal, 0));
  sendJson(res, 200, {
    ok: true,
    summary: {
      active: holdings.length,
      pending: pending.length,
      totalValue,
      totalPrincipal,
      roiAccrued: round2(holdings.reduce((s, h) => s + h.roiAccrued, 0)),
    },
    holdings,
    pending,
  });
});

route('GET', '/api/admin/customers', (req, res) => {
  if (!requireAdmin(req, res)) return;
  sendJson(res, 200, {
    ok: true,
    customers: store.state.users.map((u) => ({ ...publicUser(u), orders: store.ordersForUser(u.id).length })),
  });
});

// ---- tax statements (admin) ----
route('GET', '/api/admin/tax', (req, res) => {
  if (!requireAdmin(req, res)) return;
  sendJson(res, 200, {
    ok: true,
    method: COST_BASIS_METHOD,
    statements: allTaxStatements(),
    documents: store.allTaxDocuments().slice().sort((a, b) => (b.year - a.year || String(a.createdAt).localeCompare(String(b.createdAt)))),
    customers: store.state.users.map((u) => ({ id: u.id, email: u.email, fullName: u.fullName || u.email })),
  });
});

route('POST', '/api/admin/tax/documents', async (req, res) => {
  if (!requireAdmin(req, res)) return;
  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendError(res, 400, 'invalid_json', 'Invalid request body.');
  }
  const userId = body.userId || null;
  if (userId && !store.findUserById(userId)) return sendError(res, 400, 'bad_customer', 'Unknown customer.');
  const year = Number(body.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return sendError(res, 400, 'bad_year', 'A valid tax year is required.');
  const formType = String(body.formType || 'Notice').slice(0, 24);
  const title = String(body.title || '').trim().slice(0, 120);
  if (!title) return sendError(res, 400, 'bad_title', 'A document title is required.');

  const now = new Date().toISOString();
  const doc = store.addTaxDocument({
    id: store.nextId('taxdoc'),
    userId,
    scope: userId ? 'user' : 'all',
    year,
    formType,
    title,
    note: String(body.note || '').slice(0, 400),
    // Documents are created as drafts; an administrator must publish explicitly.
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
    createdBy: 'admin',
  });
  store.audit({ type: 'tax.document.create', actor: 'admin', documentId: doc.id, userId, year, ip: clientIp(req) });
  sendJson(res, 201, { ok: true, document: doc });
});

route('PATCH', '/api/admin/tax/documents/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const doc = store.findTaxDocument(params.id);
  if (!doc) return sendError(res, 404, 'not_found', 'Document not found.');
  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendError(res, 400, 'invalid_json', 'Invalid request body.');
  }
  const patch = {};
  if (body.title != null) patch.title = String(body.title).trim().slice(0, 120);
  if (body.note != null) patch.note = String(body.note).slice(0, 400);
  if (body.formType != null) patch.formType = String(body.formType).slice(0, 24);
  if (body.status != null) {
    if (!['draft', 'published'].includes(body.status)) return sendError(res, 400, 'bad_status', 'Status must be draft or published.');
    patch.status = body.status;
    patch.publishedAt = body.status === 'published' ? new Date().toISOString() : null;
  }
  const updated = store.updateTaxDocument(doc.id, patch);
  store.audit({ type: 'tax.document.update', actor: 'admin', documentId: doc.id, status: updated.status, ip: clientIp(req) });
  sendJson(res, 200, { ok: true, document: updated });
});

route('GET', '/api/admin/audit-logs', (req, res) => {
  if (!requireAdmin(req, res)) return;
  sendJson(res, 200, { ok: true, events: store.recentAudit(100) });
});

route('GET', '/api/admin/products', (req, res) => {
  if (!requireAdmin(req, res)) return;
  sendJson(res, 200, { ok: true, products: withOverrides(listProducts()) });
});

route('PATCH', '/api/admin/products/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const base = productById(params.id) || PRODUCTS.find((p) => p.slug === params.id);
  if (!base) return sendError(res, 404, 'not_found', 'Product not found.');
  const patch = {};
  for (const k of ['premiumPct', 'minQty']) if (body[k] != null) patch[k] = Number(body[k]);
  if (Object.keys(patch).length) setOverride(base.id, patch);
  // Stock is kept alongside the other persisted catalog state.
  if (body.units != null) {
    const units = Math.max(0, Math.floor(Number(body.units) || 0));
    setStock(base.id, units);
    patch.units = units;
  }
  store.audit({ type: 'admin.product.update', actor: 'admin', productId: base.id, patch });
  sendJson(res, 200, { ok: true, product: applyOverrides(base) });
});

route('PATCH', '/api/admin/orders/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const order = store.findOrderById(params.id);
  if (!order) return sendError(res, 404, 'not_found', 'Order not found.');
  const patch = {};
  if (body.status) patch.status = body.status;
  if (body.paymentStatus) patch.paymentStatus = body.paymentStatus;
  if (body.approverRole) patch.approverRole = body.approverRole;
  if (body.approver != null) patch.approver = body.approver;
  if (body.fulfillment) patch.fulfillment = { ...order.fulfillment, ...body.fulfillment };

  // Reserve inventory only on server-confirmed paid status.
  if (patch.status === 'paid' && order.status !== 'paid') {
    for (const line of order.items) {
      setStock(line.id, Math.max(0, stockFor(line.id) - line.qty));
    }
    patch.paymentStatus = patch.paymentStatus || 'confirmed';
  }
  if (patch.status === 'paid' || patch.paymentStatus === 'confirmed') {
    patch.approvedAt = new Date().toISOString();
  }
  const updated = store.updateOrder(order.id, patch);
  store.audit({ type: 'admin.order.update', actor: 'admin', orderId: order.id, patch });
  // Tell the customer the moment their payment clears.
  const becamePaid =
    (patch.status === 'paid' && order.status !== 'paid') ||
    (patch.paymentStatus === 'confirmed' && order.paymentStatus !== 'confirmed');
  if (becamePaid) {
    notify(order.userId, 'order.paid', { orderId: order.id, reference: order.id, total: order.total });
  }
  sendJson(res, 200, { ok: true, order: orderView(updated) });
});

route('PATCH', '/api/admin/customers/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const user = store.findUserById(params.id);
  if (!user) return sendError(res, 404, 'not_found', 'Customer not found.');
  const patch = {};
  for (const k of ['verificationStatus', 'identityProviderVerified']) if (body[k] != null) patch[k] = body[k];
  const updated = store.updateUser(user.id, patch);
  store.audit({ type: 'admin.customer.update', actor: 'admin', customerId: user.id, patch });
  sendJson(res, 200, { ok: true, customer: publicUser(updated) });
});

route('DELETE', '/api/admin/customers/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const user = store.findUserById(params.id);
  if (!user) return sendError(res, 404, 'not_found', 'Customer not found.');
  if (String(body.confirm || '').trim().toLowerCase() !== 'delete' || String(body.email || '').toLowerCase() !== user.email) {
    return sendError(res, 400, 'confirm_required', 'Enter the account email and type DELETE to confirm.');
  }
  store.deleteUser(user.id);
  store.audit({ type: 'admin.customer.delete', actor: 'admin', customerId: user.id, email: user.email });
  sendJson(res, 200, { ok: true });
});

// ---- admin: verification review ----
route('GET', '/api/admin/verifications', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const rows = store
    .allVerifications()
    .map(verificationView)
    .sort((a, b) => {
      const pa = a.status === 'pending' ? 0 : 1;
      const pb = b.status === 'pending' ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0);
    });
  sendJson(res, 200, { ok: true, verifications: rows });
});

route('PATCH', '/api/admin/verifications/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const record = store.findVerification(params.id);
  if (!record) return sendError(res, 404, 'not_found', 'Submission not found.');
  const status = ['approved', 'rejected', 'pending'].includes(body.status) ? body.status : record.status;
  const updated = store.updateVerification(record.id, {
    status,
    note: body.note != null ? String(body.note) : record.note || '',
    reviewedAt: new Date().toISOString(),
  });
  // Reflect approvals on the customer's KYC flags. Provider-only verification
  // flags (identityProviderVerified / verificationStatus) are never set here.
  const approved = store.verificationsForUser(record.userId).filter((s) => s.status === 'approved').map((s) => s.step);
  store.updateUser(record.userId, {
    kyc: { identityComplete: approved.includes('identity'), addressComplete: approved.includes('address') },
  });
  store.audit({ type: 'admin.kyc.review', actor: 'admin', verificationId: record.id, status });
  // Tell the customer their identity review outcome.
  if (status === 'approved') notify(record.userId, 'kyc.approved', { step: record.step });
  else if (status === 'rejected') notify(record.userId, 'kyc.rejected', { step: record.step, note: updated.note || '' });
  sendJson(res, 200, { ok: true, submission: verificationView(updated) });
});

// ---- admin: support inbox ----
route('GET', '/api/admin/support', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const tickets = store
    .allTickets()
    .map(ticketView)
    .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  sendJson(res, 200, { ok: true, tickets });
});

route('PATCH', '/api/admin/support/:id', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const ticket = store.findTicketById(params.id);
  if (!ticket) return sendError(res, 404, 'not_found', 'Ticket not found.');
  const patch = {};
  if (body.status != null) {
    if (!['open', 'pending', 'resolved'].includes(body.status)) {
      return sendError(res, 400, 'bad_status', 'Status must be open, pending or resolved.');
    }
    patch.status = body.status;
  }
  if (body.priority != null) patch.priority = String(body.priority).slice(0, 24);
  const updated = store.updateTicket(ticket.id, patch);
  store.audit({ type: 'admin.ticket.update', actor: 'admin', ticketId: ticket.id, patch });
  sendJson(res, 200, { ok: true, ticket: ticketView(updated) });
});

route('POST', '/api/admin/support/:id/messages', async (req, res, params) => {
  if (!requireAdmin(req, res)) return;
  const body = await readBody(req).catch(() => ({}));
  const ticket = store.findTicketById(params.id);
  if (!ticket) return sendError(res, 404, 'not_found', 'Ticket not found.');
  const text = String(body.body || '').trim().slice(0, 4000);
  if (!text) return sendError(res, 400, 'empty_message', 'Enter a message.');
  const now = new Date().toISOString();
  store.addTicketMessage(ticket.id, { id: store.nextId('msg'), from: 'admin', body: text, at: now });
  // A support reply hands the thread back to the customer ('pending').
  const updated = store.updateTicket(ticket.id, { status: 'pending' });
  store.audit({ type: 'support.message', actor: 'admin', ticketId: ticket.id, from: 'admin' });
  sendJson(res, 201, { ok: true, ticket: ticketView(updated) });
});

// ---- static SPA ----
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const filePath = path.join(DIST, path.normalize(pathname).replace(/^(\.\.[/\\])+/, ''));
  if (fs.existsSync(DIST) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath);
    // HTML is never cached (it references hashed assets, so a stale copy would
    // pin the browser to an old bundle). Hashed assets are immutable.
    const isHtml = ext === '.html';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': isHtml ? 'no-store, must-revalidate' : 'public, max-age=31536000, immutable',
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }
  const index = path.join(DIST, 'index.html');
  if (fs.existsSync(index)) {
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store, must-revalidate' });
    fs.createReadStream(index).pipe(res);
    return;
  }
  sendError(res, 404, 'not_found', 'Not found. Run `npm run build` to serve the SPA.');
}

export function createApp() {
  startSpotFeed();
  // Render is the API only — the SPA is hosted by Cloudflare. Set
  // SERVE_STATIC=false there to stop serving the built `dist/` bundle from this
  // process. Local `npm start` leaves it unset and still serves the SPA.
  const serveSpa = process.env.SERVE_STATIC !== 'false';
  return async function handler(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        for (const r of routes) {
          if (r.method !== req.method) continue;
          const m = r.regex.exec(url.pathname);
          if (!m) continue;
          const params = {};
          r.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));
          await r.handler(req, res, params);
          return;
        }
        return sendError(res, 404, 'not_found', `No route for ${req.method} ${url.pathname}`);
      }
      if (serveSpa && req.method === 'GET') return serveStatic(req, res);
      return sendError(
        res,
        404,
        'not_found',
        serveSpa ? 'Not found.' : 'This service only exposes /api/*; the frontend is served by Cloudflare.',
      );
    } catch (err) {
      const code = err.message === 'invalid_json' ? 400 : 500;
      sendError(res, code, err.message || 'server_error', 'Request could not be processed.');
    }
  };
}
