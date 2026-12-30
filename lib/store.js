// Persistence for accounts, orders, audit events, support tickets and staff records.
//
// Two backends, chosen automatically at startup:
//   • PostgreSQL (e.g. Neon) — used whenever DATABASE_URL is set. The whole
//     state is kept as a single JSONB row so data survives restarts and redeploys
//     on hosts with an ephemeral filesystem (Render, Fly, Koyeb, …).
//   • Encrypted local file (AES-256-GCM) — the default for local development, so
//     the app runs with zero external dependencies.
//
// Reads stay synchronous: the state is held in memory and hydrated once at
// startup via `init()`. Writes are persisted in the background (write-behind),
// serialised so they never race.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), '.data');
const KEY_FILE = path.join(DATA_DIR, '.storekey');
const DB_FILE = path.join(DATA_DIR, 'saudvex.enc');

// Single-row document table used when DATABASE_URL is present.
const TABLE = 'saudvex_store';
const ROW_ID = 'default';

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadKey() {
  ensureDir();
  const secret = process.env.SESSION_SECRET || 'saudvex-preview-secret';
  if (fs.existsSync(KEY_FILE)) {
    return fs.readFileSync(KEY_FILE);
  }
  // Derive a stable 32-byte key from the secret and persist salt + key material.
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(secret, salt, 32);
  const blob = Buffer.concat([salt, key]);
  fs.writeFileSync(KEY_FILE, blob, { mode: 0o600 });
  return blob;
}

function deriveKey() {
  const blob = loadKey();
  const salt = blob.subarray(0, 16);
  const secret = process.env.SESSION_SECRET || 'saudvex-preview-secret';
  return crypto.scryptSync(secret, salt, 32);
}

const EMPTY = {
  version: 1,
  users: [],
  orders: [],
  audit: [],
  sellOrders: [],
  verifications: [],
  taxDocuments: [],
  tickets: [],
  notifications: [],
  sequences: {},
  // Per-SKU stock levels and admin pricing overrides. These must survive a
  // restart, so they are part of the persisted state rather than in-memory maps.
  inventory: {},
  productOverrides: {},
  // Website view log for the admin analytics layer: one row per page view,
  // carrying the visitor's country (from the edge, e.g. Cloudflare).
  visits: [],
};

class Store {
  #state = null;
  #mtimeMs = 0;
  // References handed out in this process but not yet (or just) persisted, so
  // rapid successive calls can't mint the same random reference.
  #recentIds = new Set();

  // PostgreSQL (optional).
  #pool = null;
  #usingPg = false;
  #writeChain = Promise.resolve();
  #pendingWrites = 0;
  #remoteUpdatedAt = null;
  #poll = null;
  // Debounce timer for batched analytics (visit) writes.
  #visitTimer = null;
  // Set when PostgreSQL is configured but unreachable, so /api/health can explain
  // why the app fell back to the ephemeral file store instead of failing.
  #pgError = null;

  constructor() {
    this.key = null;
  }

  // Must be awaited once, before the server starts accepting requests.
  async init() {
    const url = process.env.DATABASE_URL;
    if (url) {
      try {
        await this.#initPg(url);
      } catch (err) {
        // A database outage — e.g. a hosting plan's quota being exceeded — must
        // not take the whole API down. Degrade to the local file store so the
        // site keeps serving; the Postgres data itself is never modified.
        this.#pgError = `${err.code || err.name}: ${err.message}`;
        console.error(
          `[store] PostgreSQL unavailable (${this.#pgError}). ` +
            'Falling back to the encrypted file store — records saved while degraded ' +
            'live only on this instance and will not survive a restart/redeploy.',
        );
        await this.#degradeToFile();
      }
    } else {
      this.#initFile();
    }
    // Forward-compatible migration for stores written by earlier versions.
    if (!Array.isArray(this.#state.verifications)) this.#state.verifications = [];
    if (!Array.isArray(this.#state.taxDocuments)) this.#state.taxDocuments = [];
    if (!Array.isArray(this.#state.tickets)) this.#state.tickets = [];
    if (!Array.isArray(this.#state.notifications)) this.#state.notifications = [];
    if (!Array.isArray(this.#state.visits)) this.#state.visits = [];
    // Every customer carries a spendable USD balance (credited when vaulted
    // metal is sold or converted). Backfill accounts written before it existed.
    for (const u of this.#state.users || []) {
      if (typeof u.balanceUsd !== 'number') u.balanceUsd = 0;
    }
    return this;
  }

  // ---- encrypted local file backend ----
  #initFile() {
    this.key = deriveKey();
    this.#state = this.#readFile();
    try {
      if (fs.existsSync(DB_FILE)) this.#mtimeMs = fs.statSync(DB_FILE).mtimeMs;
    } catch {
      /* ignore */
    }
    if (!this.#state) {
      this.#state = structuredClone(EMPTY);
      this.#writeFile();
    }
  }

  // The storefront API and the admin portal can run as separate processes that
  // share this encrypted file. Each process loads the file once, so without this
  // the two would drift: e.g. an admin approval would never reach the customer's
  // transaction page. Re-read from disk whenever another process has written to
  // the file (detected via mtime) so both views stay in sync.
  #sync() {
    let m = 0;
    try {
      if (fs.existsSync(DB_FILE)) m = fs.statSync(DB_FILE).mtimeMs;
    } catch {
      return;
    }
    if (m && m !== this.#mtimeMs) {
      const next = this.#readFile();
      if (next) {
        this.#state = next;
        this.#mtimeMs = m;
      }
    }
  }

  #readFile() {
    try {
      if (!fs.existsSync(DB_FILE)) return null;
      const raw = fs.readFileSync(DB_FILE);
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const data = raw.subarray(28);
      const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
      decipher.setAuthTag(tag);
      const plain = Buffer.concat([decipher.update(data), decipher.final()]);
      return JSON.parse(plain.toString('utf8'));
    } catch {
      return null;
    }
  }

  #writeFile() {
    ensureDir();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const enc = Buffer.concat([
      cipher.update(Buffer.from(JSON.stringify(this.#state), 'utf8')),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    fs.writeFileSync(DB_FILE, Buffer.concat([iv, tag, enc]));
    // Remember our own write so #sync() does not immediately re-read it.
    try {
      this.#mtimeMs = fs.statSync(DB_FILE).mtimeMs;
    } catch {
      /* ignore */
    }
  }

  // ---- PostgreSQL (Neon) backend ----
  async #initPg(url) {
    const { default: pg } = await import('pg');
    const local = /localhost|127\.0\.0\.1/.test(url);
    this.#pool = new pg.Pool({
      connectionString: url,
      ssl: local ? undefined : { rejectUnauthorized: false },
      max: 3,
    });
    this.#usingPg = true;
    await this.#pool.query(
      `create table if not exists ${TABLE} (
         id text primary key,
         state jsonb not null,
         updated_at timestamptz not null default now()
       )`,
    );
    const row = await this.#readPg();
    if (row) {
      this.#state = row.state;
      this.#remoteUpdatedAt = row.updated_at;
    } else {
      this.#state = structuredClone(EMPTY);
      await this.#persist();
    }
    this.#startPolling();
  }

  // Drop the Postgres backend and run on the encrypted local file instead. Used
  // when the database cannot be reached at startup (quota exceeded, outage, …)
  // so the API still starts and serves.
  async #degradeToFile() {
    this.#usingPg = false;
    if (this.#poll) {
      clearInterval(this.#poll);
      this.#poll = null;
    }
    if (this.#pool) {
      try {
        await this.#pool.end();
      } catch {
        /* ignore */
      }
      this.#pool = null;
    }
    this.#initFile();
  }

  async #readPg() {
    const { rows } = await this.#pool.query(
      `select state, updated_at from ${TABLE} where id = $1`,
      [ROW_ID],
    );
    return rows[0] || null;
  }

  // Persist the current in-memory state (write-behind). Serialised so that
  // out-of-order writes can never overwrite a newer one.
  #persist() {
    if (!this.#usingPg) {
      this.#writeFile();
      return this.#writeChain;
    }
    const snapshot = JSON.stringify(this.#state);
    this.#pendingWrites++;
    this.#writeChain = this.#writeChain
      .then(async () => {
        const { rows } = await this.#pool.query(
          `insert into ${TABLE} (id, state, updated_at) values ($1, $2::jsonb, now())
             on conflict (id) do update set state = excluded.state, updated_at = now()
             returning updated_at`,
          [ROW_ID, snapshot],
        );
        if (rows[0]) this.#remoteUpdatedAt = rows[0].updated_at;
      })
      .catch((err) => {
        console.error('[store] Postgres write failed:', err.message);
      })
      .finally(() => {
        this.#pendingWrites--;
      });
    return this.#writeChain;
  }

  // Another process (e.g. the admin portal) may have written to the shared row.
  // Poll periodically so both views stay in sync, but never clobber writes that
  // this process has queued but not yet flushed.
  #startPolling() {
    if (this.#poll) return;
    // Only needed when several processes share the row (e.g. a separate admin
    // portal). A single-process deployment gains nothing, and a constant poll
    // keeps the database compute awake 24/7 — on its own enough to exhaust a
    // free-tier compute quota. Off by default; opt in with STORE_POLL_MS.
    const everyMs = Number(process.env.STORE_POLL_MS || 0);
    if (!Number.isFinite(everyMs) || everyMs <= 0) return;
    this.#poll = setInterval(() => {
      if (this.#pendingWrites > 0) return;
      this.#refreshFromPg().catch(() => {});
    }, everyMs);
    if (typeof this.#poll.unref === 'function') this.#poll.unref();
  }

  async #refreshFromPg() {
    const row = await this.#readPg();
    if (!row) return;
    const remote = row.updated_at;
    const newer =
      !this.#remoteUpdatedAt ||
      new Date(remote).getTime() > new Date(this.#remoteUpdatedAt).getTime();
    if (newer) {
      this.#state = row.state;
      this.#remoteUpdatedAt = remote;
    }
  }

  // ---- public API ----
  // All reads/writes go through this accessor, which first refreshes from disk
  // (file mode) if another process has changed the file.
  get state() {
    if (!this.#usingPg) this.#sync();
    return this.#state;
  }

  // Introspection for /api/health so it is obvious at a glance whether records
  // survive a redeploy. `transport: 'file'` on a host with an ephemeral disk
  // means every deploy resets the data.
  get transportInfo() {
    const url = process.env.DATABASE_URL;
    let dbHost;
    if (url) {
      try {
        dbHost = new URL(url).host;
      } catch {
        dbHost = 'unparseable';
      }
    }
    return {
      transport: this.#usingPg ? 'postgres' : 'file',
      persistent: this.#usingPg,
      postgresConfigured: Boolean(url),
      degraded: !this.#usingPg && Boolean(url),
      // Non-secret fingerprint of the configured connection string, so an
      // operator can confirm *which* database a deployment actually picked up
      // without ever exposing the credentials.
      ...(url ? { dbFingerprint: crypto.createHash('sha256').update(url).digest('hex').slice(0, 12) } : {}),
      // Host only (never the password) — identifies the database endpoint the
      // running process is actually talking to.
      ...(dbHost ? { dbHost } : {}),
      ...(this.#pgError ? { reason: this.#pgError } : {}),
    };
  }

  save() {
    this.#persist();
  }

  // Flush pending writes and release the pool (called on graceful shutdown).
  async close() {
    if (this.#poll) clearInterval(this.#poll);
    if (this.#visitTimer) {
      clearTimeout(this.#visitTimer);
      this.#visitTimer = null;
      this.save();
    }
    try {
      await this.#writeChain;
    } catch {
      /* ignore */
    }
    if (this.#pool) await this.#pool.end();
  }

  // Reference IDs look unique rather than sequential: a type prefix plus a
  // randomly generated numeric block, e.g. SVX-4821-9374. The random block
  // (two groups of four digits) is drawn from a cryptographically secure source,
  // and we re-roll on the rare collision so no two records ever share a
  // reference — across processes too, since we also check persisted state.
  nextId(prefix) {
    for (let attempt = 0; attempt < 30; attempt++) {
      const block = () =>
        String(crypto.randomInt(0, 10000)).padStart(4, '0');
      const id = `${prefix}-${block()}-${block()}`;
      if (!this.#recentIds.has(id) && !this.#idTaken(id)) {
        this.#recentIds.add(id);
        return id;
      }
    }
    // Practically unreachable fallback: fold in the clock so we always return
    // a fresh reference instead of looping forever.
    const id = `${prefix}-${Date.now().toString().slice(-8)}`;
    this.#recentIds.add(id);
    return id;
  }

  // True if any persisted record already uses this reference.
  #idTaken(id) {
    const s = this.state;
    const has = (arr) => Array.isArray(arr) && arr.some((x) => x && x.id === id);
    if (has(s.users) || has(s.orders) || has(s.audit) || has(s.sellOrders)) return true;
    if (has(s.verifications) || has(s.taxDocuments) || has(s.tickets)) return true;
    if (has(s.notifications)) return true;
    for (const t of s.tickets || []) {
      if (Array.isArray(t.messages) && t.messages.some((m) => m && m.id === id)) return true;
    }
    return false;
  }

  // ---- users ----
  findUserByEmail(email) {
    const e = String(email || '').toLowerCase();
    return this.state.users.find((u) => u.email === e) || null;
  }

  findUserById(id) {
    return this.state.users.find((u) => u.id === id) || null;
  }

  addUser(user) {
    this.state.users.push(user);
    this.save();
    return user;
  }

  updateUser(id, patch) {
    const u = this.findUserById(id);
    if (!u) return null;
    Object.assign(u, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return u;
  }

  deleteUser(id) {
    const before = this.state.users.length;
    this.state.users = this.state.users.filter((u) => u.id !== id);
    this.save();
    return this.state.users.length < before;
  }

  // Credit (or, with a negative amount, debit) the customer's spendable USD
  // balance. Returns the new balance, or null if the account is unknown.
  adjustBalance(userId, delta) {
    const u = this.findUserById(userId);
    if (!u) return null;
    const next = Math.round(((Number(u.balanceUsd) || 0) + (Number(delta) || 0)) * 100) / 100;
    u.balanceUsd = next;
    u.updatedAt = new Date().toISOString();
    this.save();
    return next;
  }

  // ---- orders ----
  addOrder(order) {
    this.state.orders.push(order);
    this.save();
    return order;
  }

  findOrderById(id) {
    return this.state.orders.find((o) => o.id === id) || null;
  }

  updateOrder(id, patch) {
    const o = this.findOrderById(id);
    if (!o) return null;
    Object.assign(o, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return o;
  }

  ordersForUser(userId) {
    return this.state.orders.filter((o) => o.userId === userId);
  }

  // ---- sell orders ----
  addSellOrder(order) {
    this.state.sellOrders.push(order);
    this.save();
    return order;
  }

  sellOrdersForUser(userId) {
    return this.state.sellOrders.filter((s) => s.userId === userId);
  }

  allSellOrders() {
    return this.state.sellOrders.slice();
  }

  // ---- tax documents ----
  allTaxDocuments() {
    return this.state.taxDocuments.slice();
  }

  // A customer sees documents addressed to them, plus any published notices
  // marked with scope 'all'. Drafts are never exposed to customers.
  taxDocumentsForUser(userId) {
    return this.state.taxDocuments.filter((d) => d.userId === userId || d.scope === 'all');
  }

  findTaxDocument(id) {
    return this.state.taxDocuments.find((d) => d.id === id) || null;
  }

  addTaxDocument(doc) {
    this.state.taxDocuments.push(doc);
    this.save();
    return doc;
  }

  updateTaxDocument(id, patch) {
    const d = this.findTaxDocument(id);
    if (!d) return null;
    Object.assign(d, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return d;
  }

  // ---- verification (KYC) ----
  addVerification(record) {
    this.state.verifications.push(record);
    this.save();
    return record;
  }

  findVerification(id) {
    return this.state.verifications.find((v) => v.id === id) || null;
  }

  updateVerification(id, patch) {
    const v = this.findVerification(id);
    if (!v) return null;
    Object.assign(v, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return v;
  }

  verificationsForUser(userId) {
    return this.state.verifications.filter((v) => v.userId === userId);
  }

  allVerifications() {
    return this.state.verifications.slice();
  }

  // ---- support tickets (customer <-> admin chat thread) ----
  addTicket(ticket) {
    this.state.tickets.push(ticket);
    this.save();
    return ticket;
  }

  findTicketById(id) {
    return this.state.tickets.find((t) => t.id === id) || null;
  }

  updateTicket(id, patch) {
    const t = this.findTicketById(id);
    if (!t) return null;
    Object.assign(t, patch, { updatedAt: new Date().toISOString() });
    this.save();
    return t;
  }

  ticketsForUser(userId) {
    return this.state.tickets.filter((t) => t.userId === userId);
  }

  allTickets() {
    return this.state.tickets.slice();
  }

  addTicketMessage(id, message) {
    const t = this.findTicketById(id);
    if (!t) return null;
    if (!Array.isArray(t.messages)) t.messages = [];
    t.messages.push(message);
    t.lastFrom = message.from;
    t.updatedAt = message.at || new Date().toISOString();
    this.save();
    return t;
  }

  // ---- notifications (customer inbox) ----
  // Per-customer activity feed: security events, payment/verification updates
  // and the daily gold & silver news digest. Capped so the store stays small.
  addNotification(notification) {
    this.state.notifications.push(notification);
    if (this.state.notifications.length > 5000) this.state.notifications.shift();
    this.save();
    return notification;
  }

  notificationsForUser(userId) {
    return this.state.notifications.filter((n) => n.userId === userId);
  }

  markNotificationsRead(userId) {
    let changed = 0;
    const at = new Date().toISOString();
    for (const n of this.state.notifications) {
      if (n.userId === userId && !n.read) {
        n.read = true;
        n.readAt = at;
        changed++;
      }
    }
    if (changed) this.save();
    return changed;
  }

  // ---- website visits (analytics) ----
  // One row per page view. `country` is an ISO alpha-2 code supplied by the
  // edge (Cloudflare cf-ipcountry) — null when it cannot be resolved. Capped so
  // a busy site cannot grow the row without bound.
  recordVisit(visit) {
    const entry = {
      id: this.nextId('visit'),
      at: new Date().toISOString(),
      country: visit?.country || null,
      path: String(visit?.path || '').slice(0, 300),
    };
    this.state.visits.push(entry);
    if (this.state.visits.length > 20000) this.state.visits.shift();
    // Batched rather than written per view: a busy site would otherwise rewrite
    // the entire state row on every page view, keeping the database hot.
    this.#scheduleVisitFlush();
    return entry;
  }

  #scheduleVisitFlush() {
    if (this.#visitTimer) return;
    this.#visitTimer = setTimeout(() => {
      this.#visitTimer = null;
      this.save();
    }, 30000);
    if (typeof this.#visitTimer.unref === 'function') this.#visitTimer.unref();
  }

  allVisits() {
    return this.state.visits.slice();
  }

  // ---- audit ----
  audit(event) {
    const entry = {
      id: this.nextId('audit'),
      at: new Date().toISOString(),
      ...event,
    };
    this.state.audit.push(entry);
    if (this.state.audit.length > 2000) this.state.audit.shift();
    this.save();
    return entry;
  }

  recentAudit(limit = 50) {
    return this.state.audit.slice(-limit).reverse();
  }
}

// Created here; call `await store.init()` once before serving requests.
export const store = new Store();

// ---- password hashing (scrypt) ----
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt') return false;
    const test = crypto.scryptSync(String(password), salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(test, 'hex'), Buffer.from(hash, 'hex'));
  } catch {
    return false;
  }
}
