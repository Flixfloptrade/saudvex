// Cloudflare Worker entry point.
//
// Serves the compiled SPA (the `dist/` bundle, wired up as the ASSETS binding in
// wrangler.jsonc) and proxies `/api/*` to the Saudvex backend on Render.
//
// The React app talks to the API at the same origin (const BASE = '/api') and
// Cloudflare cannot proxy to an external domain via _redirects, so this Worker
// forwards the request instead. The browser still sees a single origin, which
// means the session cookie keeps working with no CORS and no code changes.
//
// Configure the backend origin in the Cloudflare Worker:
//   Settings → Variables and Secrets → BACKEND_URL = https://<your-app>.onrender.com

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      const backend = String(env.BACKEND_URL || '').replace(/\/+$/, '');
      if (!backend) {
        return new Response('BACKEND_URL variable is not set', { status: 500 });
      }

      const target = backend + url.pathname + url.search;

      // Forward the original headers (cookies, content-type, auth …) but let
      // fetch derive Host from the target URL.
      const headers = new Headers(request.headers);
      headers.delete('host');

      const init = { method: request.method, headers };
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        init.body = request.body;
      }

      // Return the backend response as-is so Set-Cookie headers pass through.
      return fetch(target, init);
    }

    // Everything else is a static asset. `not_found_handling` is set to
    // "single-page-application" in wrangler.jsonc, so client-side routes such as
    // /shop, /admin and /account fall back to index.html automatically.
    return env.ASSETS.fetch(request);
  },
};
