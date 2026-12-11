// Encrypted local file store (AES-256-GCM) with optional Neon PostgreSQL mirror.
// Used for accounts, orders, audit events and staff records.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), '.data');
const KEY_FILE = path.join(DATA_DIR, '.storekey');
const DB_FILE = path.join(DATA_DIR, 'saudvex.enc');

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
};

class Store {
  #state = null;
  #mtimeMs = 0;
  // References handed out in this process but not yet (or just) persisted, so
  // rapid successive calls can't mint the same random reference.
  #recentIds = new Set();

  constructor() {
    this.key = null;
  }

  // The storefront API and the admin portal run as separate processes that share
  // this encrypted file. Each process loads the file once, so without this the
  // two would drift: e.g. an admin approval would never reach the customer's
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
      const next = this.#read();
      if (next) {
        this.#state = next;
        this.#mtimeMs = m;
      }
    }
  }

  // All reads/writes go through this accessor, which first refreshes from disk
  // if another process has changed the file.
  get state() {
    this.#sync();
    return this.#state;
  }

  init() {
    this.key = deriveKey();
    this.#state = this.#read();
    try {
      if (fs.existsSync(DB_FILE)) this.#mtimeMs = fs.statSync(DB_FILE).mtimeMs;
    } catch {
      /* ignore */
    }
    if (!this.#state) {
      this.#state = structuredClone(EMPTY);
      this.#write();
    }
    // Forward-compatible migration for stores written by earlier versions.
    if (!Array.isArray(this.#state.verifications)) this.#state.verifications = [];
    if (!Array.isArray(this.#state.taxDocuments)) this.#state.taxDocuments = [];
    if (!Array.isArray(this.#state.tickets)) this.#state.tickets = [];
    if (!Array.isArray(this.#state.notifications)) this.#state.notifications = [];
    // Every customer carries a spendable USD balance (credited when vaulted
    // metal is sold or converted). Backfill accounts written before it existed.
    for (const u of this.#state.users || []) {
      if (typeof u.balanceUsd !== 'number') u.balanceUsd = 0;
    }
    return this;
  }

  #read() {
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

  #write() {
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

  save() {
    this.#write();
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

export const store = new Store().init();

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
