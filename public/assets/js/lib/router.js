/**
 * Minimal client-side router: clean URLs without page reloads.
 * The host (Cloudflare Pages / Netlify) serves index.html for every unknown path,
 * and this file decides which page to show.
 */
const routes = [];
let current = null;
let onChange = () => {};

/** route('/b/:slug', loader) — loader receives { params, query, signal } */
export function route(pattern, handler) {
  const keys = [];
  const re = new RegExp(`^${pattern
    .replace(/\/+$/, '')
    .replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; })}/?$`);
  routes.push({ re, keys, handler });
}

export function match(pathname) {
  for (const r of routes) {
    const m = r.re.exec(pathname);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => {
        try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; }
      });
      return { handler: r.handler, params };
    }
  }
  return null;
}

export function navigate(url, { replace = false } = {}) {
  const u = new URL(url, location.origin);
  if (u.origin !== location.origin) { location.href = u.href; return; }
  if (replace) history.replaceState({}, '', u.pathname + u.search + u.hash);
  else history.pushState({}, '', u.pathname + u.search + u.hash);
  render({ scroll: !replace });
}

/** Update the query string without re-rendering (filters). */
export function setQuery(params) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') u.searchParams.delete(k);
    else u.searchParams.set(k, v);
  }
  history.replaceState({}, '', u.pathname + u.search);
}

async function render({ scroll = true } = {}) {
  if (current) current.abort();
  const controller = new AbortController();
  current = controller;
  const path = location.pathname.replace(/\/{2,}/g, '/');
  const found = match(path) || match('/404');
  const query = new URLSearchParams(location.search);
  try {
    await found.handler({ params: found.params, query, signal: controller.signal, path });
  } catch (err) {
    if (err?.name !== 'AbortError') console.error(err);
  }
  if (controller.signal.aborted) return;
  onChange(path);
  if (scroll) window.scrollTo(0, 0);
}

export function start(callback) {
  onChange = callback || onChange;
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download') || a.dataset.external !== undefined) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname.startsWith('/admin')) return;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return;
    e.preventDefault();
    navigate(url.href);
  });
  window.addEventListener('popstate', () => render({ scroll: false }));
  return render({ scroll: false });
}
