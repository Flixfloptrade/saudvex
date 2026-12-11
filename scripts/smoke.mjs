// Temporary SSR smoke test — renders every route and reports runtime errors.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import React from 'react';
import { renderToString } from 'react-dom/server';

// Resolve the ESM builds of react-router from this project's node_modules so the
// harness works on any machine (not just the original Linux workspace).
const NM = fileURLToPath(new URL('../node_modules/', import.meta.url)).replace(/\\/g, '/');

// Minimal browser stubs so contexts/pages can initialize under Node.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.window = {
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {}, removeEventListener() {}, scrollTo() {},
  setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  location: { pathname: '/', search: '' }, localStorage: globalThis.localStorage,
};
globalThis.document = {
  documentElement: { dataset: {}, classList: { add() {}, remove() {} }, lang: '', dir: '', style: {} },
  querySelector: () => null, body: { style: {} }, addEventListener() {}, removeEventListener() {},
};
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true, user: null, products: [], orders: [], metals: {} }) });

const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  resolve: {
    alias: [
      { find: /^react-router-dom$/, replacement: `${NM}/react-router-dom/dist/index.mjs` },
      { find: /^react-router\/dom$/, replacement: `${NM}/react-router/dist/development/dom-export.mjs` },
      { find: /^react-router$/, replacement: `${NM}/react-router/dist/development/index.mjs` },
    ],
  },
  ssr: { noExternal: [/react-router/] },
});
const { default: App } = await server.ssrLoadModule('/src/App.jsx');
const { MemoryRouter } = await server.ssrLoadModule('react-router-dom');
const { ThemeProvider } = await server.ssrLoadModule('/src/context/ThemeContext.jsx');
const { LanguageProvider } = await server.ssrLoadModule('/src/context/LanguageContext.jsx');
const { ToastProvider } = await server.ssrLoadModule('/src/context/ToastContext.jsx');
const { AuthProvider } = await server.ssrLoadModule('/src/context/AuthContext.jsx');
const { CartProvider } = await server.ssrLoadModule('/src/context/CartContext.jsx');

const routes = [
  '/', '/how-it-works', '/prices', '/shop', '/shop/gold', '/shop/silver', '/products/gold-bar-10g',
  '/calculator', '/sell', '/delivery', '/security', '/help', '/contact', '/returns',
  '/register', '/login', '/cart', '/checkout', '/checkout/payment', '/checkout/success', '/order-status/SVX-000001',
  '/legal/terms', '/legal/privacy', '/legal/cookies', '/legal/pricing', '/legal/shipping', '/legal/refunds', '/legal/risks', '/legal/tax',
  '/account', '/account/metals', '/account/transactions', '/account/orders', '/account/orders/SVX-1', '/account/orders/SVX-1/tracking',
  '/account/addresses', '/account/settings', '/account/settings/password', '/account/verification', '/account/verification/identity', '/account/verification/address', '/account/notifications', '/account/documents',
  '/account/funds', '/account/trade', '/account/explore', '/account/customer-care',
  '/admin/login', '/admin', '/admin/orders', '/admin/inventory', '/admin/products', '/admin/pricing', '/admin/customers', '/admin/verification',
  '/admin/payments', '/admin/fulfillment', '/admin/promotions', '/admin/support', '/admin/reports', '/admin/staff',
  '/admin/audit-logs', '/admin/settings', '/does-not-exist',
];

let failures = 0;
for (const path of routes) {
  try {
    renderToString(
      React.createElement(ThemeProvider, null,
        React.createElement(LanguageProvider, null,
          React.createElement(ToastProvider, null,
            React.createElement(AuthProvider, null,
              React.createElement(CartProvider, null,
                React.createElement(MemoryRouter, { initialEntries: [path] },
                  React.createElement(App)))))))
    );
    console.log('OK   ' + path);
  } catch (e) {
    failures++;
    console.log('FAIL ' + path + '  ->  ' + (e && e.message));
  }
}
await server.close();
console.log(failures ? `\n${failures} route(s) failed.` : '\nAll routes rendered.');
process.exit(failures ? 1 : 0);
