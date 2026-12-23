// Cloudflare Pages Function — proxies /api/* to the Saudvex backend on Render.
//
// The React app talks to the API at the same origin (const BASE = '/api'), but
// Cloudflare Pages cannot proxy to an external domain via _redirects, so this
// Function forwards the request instead. The browser still sees a single origin,
// which means the session cookie keeps working with no CORS and no code changes.
//
// Configure the backend origin in the Pages project:
//   Settings → Environment variables → BACKEND_URL = https://<your-app>.onrender.com

export async function onRequest(context) {
  const { request, env } = context;

  const backend = String(env.BACKEND_URL || '').replace(/\/+$/, '');
  if (!backend) {
    return new Response('BACKEND_URL environment variable is not set', { status: 500 });
  }

  const url = new URL(request.url);
  const target = backend + url.pathname + url.search;

  // Forward the original headers (cookies, content-type, auth …) but let fetch
  // derive Host from the target URL.
  const headers = new Headers(request.headers);
  headers.delete('host');

  const init = { method: request.method, headers };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
  }

  // Return the backend response as-is so Set-Cookie headers pass through.
  return fetch(target, init);
}
