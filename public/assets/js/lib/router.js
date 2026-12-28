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

// Back/forward (and reload) scroll positions are restored here, not by the browser: the browser
// restores as soon as the URL changes, while the old or a still loading (shorter) page is shown,
// so it lands in the wrong place, often at the footer. Each history entry gets an id; where it
// was scrolled is kept in memory, in its history.state (y) for a later visit of the site, and
// for the page being unloaded (a reload) in sessionStorage.
const scrolls = new Map();   // history entry id -> scrollY when it was left
const LEFT_KEY = 'kb:scroll';
let entryId = null;
const newId = () => Math.random().toString(36).slice(2);
/** Jump (html has smooth scrolling); older browsers without 'instant' get a plain scrollTo. */
function scrollToY(y) {
  try { window.scrollTo({ top: y, behavior: 'instant' }); } catch { window.scrollTo(0, y); }
}

/** Remember where the current entry is scrolled; writeState: also in its history.state. */
function keepScroll(writeState) {
  scrolls.set(entryId, scrollY);
  if (writeState) history.replaceState({ ...history.state, id: entryId, y: Math.round(scrollY) }, '');
}

export function navigate(url, { replace = false } = {}) {
  const u = new URL(url, location.origin);
  if (u.origin !== location.origin) { location.href = u.href; return; }
  if (replace) history.replaceState({ id: entryId }, '', u.pathname + u.search + u.hash);
  else {
    keepScroll(true);
    entryId = newId();
    history.pushState({ id: entryId }, '', u.pathname + u.search + u.hash);
  }
  render({ scroll: !replace, animate: true });
}

/** Update the query string without re-rendering (filters). */
export function setQuery(params) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(params)) {
    if (v === null || v === undefined || v === '') u.searchParams.delete(k);
    else u.searchParams.set(k, v);
  }
  history.replaceState(history.state, '', u.pathname + u.search);
}

// How the new page is drawn: by default right away. start({ swap }) can wrap it, e.g. in a view
// transition (lib/motion.js); swap(update, animate) calls update(animated) once and resolves after.
let swap = (update) => update(false);
let userScrolled = false;   // since the last render started (then a late restore must not move the page)

/** restoreY: back/forward or reload, scroll there once the page is drawn (and again when its data is in). */
async function render({ scroll = true, animate = false, restoreY } = {}) {
  if (current) current.abort();
  const controller = new AbortController();
  current = controller;
  userScrolled = false;
  const path = location.pathname.replace(/\/{2,}/g, '/');
  const found = match(path) || match('/404');
  const query = new URLSearchParams(location.search);
  let pending = null;
  let drawn = false;
  // Only the handler's synchronous part (its loading state) runs here; its data arrives later.
  const update = (animated) => {
    if (drawn || controller.signal.aborted) return;   // aborted: a newer navigation started before this one drew
    drawn = true;
    try {
      pending = found.handler({ params: found.params, query, signal: controller.signal, path });
    } catch (err) {
      pending = Promise.reject(err);
    }
    // In a transition the new page is captured as it is now, so scroll now, not after the data
    if (restoreY !== undefined) scrollToY(restoreY);
    else if (animated && scroll) { window.scrollTo(0, 0); scroll = false; }
  };
  try {
    await swap(update, animate);
  } catch (err) {
    console.error(err);
  }
  update(false);   // if the swap hook failed before drawing, draw anyway (does nothing once drawn)
  try {
    await pending;
  } catch (err) {
    if (err?.name !== 'AbortError') console.error(err);
  }
  if (controller.signal.aborted) return;
  // The skeleton may have been shorter than the page: now that the data is in, go exactly there
  if (restoreY !== undefined && !userScrolled) scrollToY(restoreY);
  onChange(path);
  if (scroll) window.scrollTo(0, 0);
}

/** start(onChange, { swap }) — swap: optional hook that draws each in-app page change (see render). */
export function start(callback, { swap: swapHook } = {}) {
  onChange = callback || onChange;
  if (swapHook) swap = swapHook;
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
  // Scroll positions (see keepScroll). After a reload, or back here from another site, this entry
  // may have one already (not when the same URL is opened again: that keeps history.state too).
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const { id, y } = history.state || {};
  let left = null;
  try { left = JSON.parse(sessionStorage.getItem(LEFT_KEY)); } catch { /* no storage: no restore */ }
  const nav = globalThis.performance?.getEntriesByType?.('navigation')[0]?.type;
  const startY = nav && nav !== 'reload' && nav !== 'back_forward' ? undefined : id && left?.id === id ? left.y : y;
  entryId = id || newId();
  history.replaceState({ ...history.state, id: entryId }, '');
  window.addEventListener('pagehide', () => {
    try { sessionStorage.setItem(LEFT_KEY, JSON.stringify({ id: entryId, y: Math.round(scrollY) })); } catch { /* ignore */ }
  });
  for (const type of ['wheel', 'touchmove', 'keydown']) {
    window.addEventListener(type, () => { userScrolled = true; }, { capture: true, passive: true });
  }
  // Back/forward: animated too, unless the browser already showed its own (swipe) animation.
  // An entry without a known position (e.g. a #fragment the browser just scrolled to) stays put.
  window.addEventListener('popstate', (e) => {
    if (entryId && history.state?.id === entryId) return;   // same page: only something over it was closed (photo-viewer.js)
    keepScroll(false);   // the entry being left (its history.state can no longer be written)
    entryId = history.state?.id || newId();
    const restoreY = scrolls.get(entryId) ?? history.state?.y;
    if (!history.state?.id) history.replaceState({ ...history.state, id: entryId }, '');
    render({ scroll: false, animate: !e.hasUAVisualTransition, restoreY });
  });
  return render({ scroll: false, restoreY: startY });
}
