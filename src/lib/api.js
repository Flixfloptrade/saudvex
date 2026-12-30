// Saudvex — API client. Talks to the Node API server (proxied at /api).
// Includes a transparent, clearly-labelled fallback so the UI keeps
// rendering if the API is briefly unreachable.

import { PRODUCTS, BUSINESS, productById } from '../../data/catalog.js';

const BASE = '/api';

async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body != null ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (${res.status})`);
    err.code = data?.error?.code || 'error';
    err.status = res.status;
    err.detail = data?.error;
    throw err;
  }
  return data;
}

// ---- local fallback (labelled) ----
const FALLBACK_SPOT = { XAU: 2653.4, XAG: 30.82 };
function fallbackSpot() {
  return {
    source: 'fallback',
    label: 'Indicative — local fallback feed',
    updatedAt: new Date().toISOString(),
    metals: {
      XAU: { code: 'XAU', name: 'Gold', unit: 'oz', price: FALLBACK_SPOT.XAU, previousClose: FALLBACK_SPOT.XAU, changePct: 0 },
      XAG: { code: 'XAG', name: 'Silver', unit: 'oz', price: FALLBACK_SPOT.XAG, previousClose: FALLBACK_SPOT.XAG, changePct: 0 },
    },
  };
}
function fallbackProducts(metal) {
  const spot = fallbackSpot();
  return PRODUCTS.filter((p) => !metal || p.metal === metal).map((p) => {
    const perGram = spot.metals[p.metal === 'gold' ? 'XAU' : 'XAG'].price / 31.1034768;
    return { ...p, price: Math.round(perGram * p.weightG * (1 + p.premiumPct) * 100) / 100, spot: spot.metals[p.metal === 'gold' ? 'XAU' : 'XAG'].price, currency: 'USD' };
  });
}

// ---- endpoints ----
export async function getPrices() {
  try {
    return await request('/prices');
  } catch {
    return { ok: true, currency: 'USD', pollMs: 5000, ...fallbackSpot() };
  }
}

export async function getProducts(metal) {
  try {
    return await request(`/products${metal ? `?metal=${metal}` : ''}`);
  } catch {
    return { ok: true, currency: 'USD', products: fallbackProducts(metal) };
  }
}

// Fire-and-forget analytics beacon. The visitor's country is resolved
// server-side from the edge header, so nothing sensitive is sent from here.
export async function recordVisit(path) {
  return request('/visit', { method: 'POST', body: { path } });
}

export async function getHealth() {
  return request('/health');
}

// Cities for a country (for the searchable city field) and postal-code
// validation. Both are proxied through the API server to two free key-less
// providers; see the /api/geo routes in lib/app.js. Pass a `state` to narrow
// the list to a single region.
export async function getCities(country, state) {
  const qs = new URLSearchParams({ country });
  if (state) qs.set('state', state);
  const res = await request(`/geo/cities?${qs.toString()}`);
  return res?.cities || [];
}

export async function verifyPostal(country, postal) {
  return request(`/geo/postal?country=${encodeURIComponent(country)}&postal=${encodeURIComponent(postal)}`);
}

// States/regions for a country, plus whether postal verification is available
// for it. When postal verification is unavailable, the region is used as the
// fallback address check; see the /api/geo/states route in lib/app.js.
export async function getStates(country) {
  const res = await request(`/geo/states?country=${encodeURIComponent(country)}`);
  return { states: res?.states || [], postalAvailable: res?.postalAvailable !== false };
}

export async function postQuote(items, method, vaultPlan) {
  return request('/quote', { method: 'POST', body: { items, method, vaultPlan } });
}

export async function getCryptoOptions() {
  return request('/crypto');
}

export async function createOrder(payload) {
  return request('/orders', { method: 'POST', body: payload });
}

export async function getSellQuote(items) {
  return request('/sell/quote', { method: 'POST', body: { items } });
}

export async function createSellOrder(payload) {
  return request('/sell/orders', { method: 'POST', body: payload });
}

export async function signup(payload) {
  return request('/auth/signup', { method: 'POST', body: payload });
}
export async function login(payload) {
  return request('/auth/login', { method: 'POST', body: payload });
}
export async function logout() {
  return request('/auth/logout', { method: 'POST' });
}
export async function getMe() {
  try {
    return await request('/auth/me');
  } catch {
    return { ok: true, user: null };
  }
}

export async function getDashboard() {
  return request('/account/dashboard');
}
export async function getAccountOrders() {
  return request('/account/orders');
}
export async function getAccountVault() {
  return request('/account/vault');
}
// Settle one unlocked vault metal into the spendable balance.
// mode: 'sell' credits the buyback value, 'convert' credits the full value.
export async function liquidateVaultHolding(orderId, metal, mode) {
  return request(`/account/vault/${orderId}/liquidate`, { method: 'POST', body: { metal, mode } });
}
// ---- tax statements ----
export async function getAccountTax() {
  return request('/account/tax');
}
export async function getAccountTaxYear(year) {
  return request(`/account/tax/${year}`);
}
// Direct download URL — same-origin so the session cookie authorises it.
export function taxStatementPdfUrl(year) {
  return `${BASE}/account/tax/${year}/statement.pdf`;
}
export async function getPaymentStatus(orderId) {
  return request(`/account/orders/${orderId}/payment-status`);
}
export async function updateProfile(patch) {
  return request('/account/profile', { method: 'PATCH', body: patch });
}
export async function changePassword(payload) {
  return request('/account/password', { method: 'POST', body: payload });
}
export async function getCheckoutProfile() {
  return request('/account/checkout-profile');
}

// ---- notifications (customer inbox) ----
export async function getNotifications() {
  return request('/account/notifications');
}
export async function markNotificationsRead() {
  return request('/account/notifications/read', { method: 'POST' });
}

// ---- verification (KYC) ----
export async function getMyVerification() {
  return request('/account/verification');
}
export async function submitVerificationStep(step, payload) {
  return request(`/account/verification/${step}`, { method: 'POST', body: payload });
}
export async function submitFinalVerification() {
  return request('/account/verification/submit', { method: 'POST' });
}

// ---- support (customer <-> admin chat) ----
export async function getSupportThread() {
  return request('/account/support');
}
export async function sendSupportMessage(body, subject, ticketId) {
  return request('/account/support/messages', { method: 'POST', body: { body, subject, ticketId } });
}
// ---- contact form (public — reaches the admin support inbox) ----
export async function sendContactMessage(payload) {
  return request('/contact', { method: 'POST', body: payload });
}
export async function getAdminSupport(token) {
  return request('/admin/support', { headers: { 'x-admin-token': token } });
}
export async function adminReplyTicket(token, id, body) {
  return request(`/admin/support/${id}/messages`, { method: 'POST', headers: { 'x-admin-token': token }, body: { body } });
}
export async function adminPatchTicket(token, id, patch) {
  return request(`/admin/support/${id}`, { method: 'PATCH', headers: { 'x-admin-token': token }, body: patch });
}
export async function getAdminVerifications(token) {
  return request('/admin/verifications', { headers: { 'x-admin-token': token } });
}
export async function adminReviewVerification(token, id, patch) {
  return request(`/admin/verifications/${id}`, { method: 'PATCH', headers: { 'x-admin-token': token }, body: patch });
}

export async function adminLogin(email, password) {
  return request('/admin/login', { method: 'POST', body: { email, password } });
}
export async function adminLogout() {
  return request('/admin/logout', { method: 'POST' });
}
export async function getAdminSummary(token) {
  return request('/admin/summary', { headers: { 'x-admin-token': token } });
}
export async function getAdminOrders(token) {
  return request('/admin/orders', { headers: { 'x-admin-token': token } });
}
export async function getAdminReports(token) {
  return request('/admin/reports', { headers: { 'x-admin-token': token } });
}
export async function getAdminVault(token) {
  return request('/admin/vault', { headers: { 'x-admin-token': token } });
}
export async function getAdminTax(token) {
  return request('/admin/tax', { headers: { 'x-admin-token': token } });
}
export async function adminCreateTaxDocument(token, body) {
  return request('/admin/tax/documents', { method: 'POST', headers: { 'x-admin-token': token }, body });
}
export async function adminUpdateTaxDocument(token, id, patch) {
  return request(`/admin/tax/documents/${id}`, { method: 'PATCH', headers: { 'x-admin-token': token }, body: patch });
}
export async function getAdminCustomers(token) {
  return request('/admin/customers', { headers: { 'x-admin-token': token } });
}
export async function getAdminProducts(token) {
  return request('/admin/products', { headers: { 'x-admin-token': token } });
}
export async function getAdminAudit(token) {
  return request('/admin/audit-logs', { headers: { 'x-admin-token': token } });
}
export async function adminPatchProduct(token, id, patch) {
  return request(`/admin/products/${id}`, { method: 'PATCH', headers: { 'x-admin-token': token }, body: patch });
}
export async function adminPatchOrder(token, id, patch) {
  return request(`/admin/orders/${id}`, { method: 'PATCH', headers: { 'x-admin-token': token }, body: patch });
}
export async function adminPatchCustomer(token, id, patch) {
  return request(`/admin/customers/${id}`, { method: 'PATCH', headers: { 'x-admin-token': token }, body: patch });
}
export async function adminDeleteCustomer(token, id, payload) {
  return request(`/admin/customers/${id}`, { method: 'DELETE', headers: { 'x-admin-token': token }, body: payload });
}

export { BUSINESS, productById, PRODUCTS };
