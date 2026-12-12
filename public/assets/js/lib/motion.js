// Motion for the public site, all progressive enhancement (styles: the "Motion" part of the CSS):
//   pageSwap()    router hook: draws the new page inside a view transition (cross-fade)
//   initMotion()  compact header once scrolled, sliding nav indicators, reveal on scroll,
//                 :active on touch (iOS needs a touch listener for it)
// Nothing here is needed to use the site: without these browser APIs, or with
// prefers-reduced-motion: reduce, pages look and work as they always did. JS only sets classes
// and CSS custom properties through the CSSOM (allowed by the CSP; no style attributes in HTML).

const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const motionOK = () => !mq?.matches;

// ---------------------------------------------------------------------------
// Pure helpers (unit tested)
// ---------------------------------------------------------------------------

/** Is a rect (getBoundingClientRect) at least partly inside a viewport of height vh? */
export const inView = (r, vh) => r.bottom > 0 && r.top < vh && (r.width > 0 || r.height > 0);

/**
 * Reveal delays for the elements entering together: the n-th element of the same parent
 * (a grid row) waits n steps, at most max - 1 steps, so a row never takes long to appear.
 */
export function staggerSteps(parents, max = 6) {
  const seen = new Map();
  return parents.map((p) => {
    const n = seen.get(p) || 0;
    seen.set(p, n + 1);
    return Math.min(n, max - 1);
  });
}

/** Box of an item inside its (possibly scrolled) positioned host, in the host's content coordinates. */
export function boxIn(item, host, { scrollLeft = 0, scrollTop = 0, clientLeft = 0, clientTop = 0 } = {}) {
  return {
    x: item.left - host.left - clientLeft + scrollLeft,
    y: item.top - host.top - clientTop + scrollTop,
    w: item.width,
    h: item.height,
  };
}

// ---------------------------------------------------------------------------
// Page transitions (router.js calls this through start({ swap }))
// ---------------------------------------------------------------------------

let active = null;
let passing = false;
let pressedInTransition = false;

/**
 * While a transition runs, the browser hit-tests the whole page as <html>, so a tap then (say a
 * second tap soon after the first) would be lost. Such a click ends the transition and goes to
 * what is under the pointer. Also when only the press was during the transition: that click
 * goes to <html> too (the shared parent of where it was pressed and released).
 */
function passClicksThrough() {
  if (passing) return;
  passing = true;
  const root = document.documentElement;
  document.addEventListener('pointerdown', (e) => { pressedInTransition = !!active && e.target === root; }, true);
  document.addEventListener('click', (e) => {
    const lost = e.target === root && (active || pressedInTransition);
    pressedInTransition = false;
    if (!lost) return;
    active?.skipTransition();
    // (an icon's <svg> has no click(): its HTML parent gets it, and the click still reaches the link)
    const el = document.elementsFromPoint(e.clientX, e.clientY).find((n) => n !== root && n instanceof HTMLElement);
    if (!el) return;
    e.stopImmediatePropagation();   // not also an "outside" click for open menus
    if (el.matches('input, select, textarea')) el.focus();
    el.click();
  }, true);
}

/**
 * Run update(animated) to draw the new page. With the View Transitions API and motion allowed,
 * it runs inside document.startViewTransition (only the synchronous first render: the page
 * handler mounts its loading state and returns; its data arrives after the transition).
 * A newer navigation skips the running transition. Returns a promise for update having run.
 */
export function pageSwap(update, animate) {
  active?.skipTransition();
  active = null;
  if (!animate || !document.startViewTransition || !motionOK() || document.visibilityState !== 'visible') {
    update(false);
    return Promise.resolve();
  }
  passClicksThrough();
  const vt = document.startViewTransition(() => update(true));
  active = vt;
  vt.ready.catch(() => {});   // rejected when skipped: expected, not an error
  vt.finished.catch(() => {}).then(() => { if (active === vt) active = null; });
  return vt.updateCallbackDone.catch(() => {});
}

// ---------------------------------------------------------------------------
// Header: compact look once the page is scrolled (visual only, its height never changes)
// ---------------------------------------------------------------------------

function compactHeader() {
  const header = document.querySelector('.header');
  if (!header) return;
  const sentinel = document.createElement('div');
  sentinel.className = 'scroll-sentinel';
  sentinel.setAttribute('aria-hidden', 'true');
  document.body.prepend(sentinel);
  new IntersectionObserver(([e]) => header.classList.toggle('is-compact', !e.isIntersecting)).observe(sentinel);
}

// ---------------------------------------------------------------------------
// Sliding indicator under the current tab (phone tab bar) and category (category strip).
// One ::before per host, placed with --ind-x/y/w/h; it slides when aria-current moves.
// ---------------------------------------------------------------------------

const hosts = new Set();
let ro = null;

function place(host, animate) {
  const sel = host.classList.contains('tabbar') ? '[aria-current] .tab__icon' : '[aria-current]';
  const item = host.querySelector(sel);
  const r = item?.getBoundingClientRect();
  if (!r || !r.width) { host.classList.remove('has-ind', 'ind-anim'); return; }
  const b = boxIn(r, host.getBoundingClientRect(), host);
  for (const [k, v] of Object.entries(b)) host.style.setProperty(`--ind-${k}`, `${v}px`);
  if (!animate || !host.classList.contains('has-ind')) {
    // First paint, resize, fonts: jump there, and only then allow sliding
    host.classList.remove('ind-anim');
    requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('ind-anim')));
  }
  host.classList.add('has-ind');
}

function addHost(host) {
  if (hosts.has(host)) return;
  hosts.add(host);
  ro?.observe(host);
  place(host, false);
}

function pruneHosts() {
  for (const h of hosts) if (!h.isConnected) { hosts.delete(h); ro?.unobserve(h); }
}

// ---------------------------------------------------------------------------
// Reveal on scroll: cards and sections below the fold fade up the first time they come in.
// Only with html.motion-ok (set here) and motion allowed; anything already in view, or not
// in this list, is never hidden. Focus inside a hidden element shows it at once.
// ---------------------------------------------------------------------------

const REVEAL = [
  '.section-head', '.cat-panel', '.rail > li', '.row-grid > li', '.prov-group', '.how-grid > li', '.cta',
  '.results-grid > li', '.plans > li', '.panel', '.info-note',
].join(',');
const STEP_MS = 40;
const REVEAL_MS = 360;
let io = null;
const groups = new Map();   // observed element -> elements it reveals (a swipe rail reveals its cards)
const seen = new WeakSet();

function scan(root) {
  if (!io || !motionOK()) return;
  const found = [];
  const list = root.matches?.(REVEAL) ? [root, ...root.querySelectorAll(REVEAL)] : root.querySelectorAll(REVEAL);
  for (const el of list) {
    if (seen.has(el)) continue;
    seen.add(el);
    if (el.closest('[aria-hidden="true"], [aria-busy="true"], .empty-state, .skeleton') || el.contains(document.activeElement)) continue;
    // Cards in a swipe rail are clipped by the rail, so the rail is what comes into view
    const target = el.parentElement?.classList.contains('rail') ? el.parentElement : el;
    found.push([el, target]);
  }
  if (!found.length) return;
  const vh = innerHeight;
  const rects = found.map(([, t]) => t.getBoundingClientRect());   // read everything, then write
  found.forEach(([el, target], i) => {
    if (inView(rects[i], vh)) return;
    el.classList.add('rv');
    if (!groups.has(target)) { groups.set(target, []); io.observe(target); }
    groups.get(target).push(el);
  });
}

function show(el, step = 0) {
  if (!el.classList.contains('rv')) return;
  if (step) el.style.setProperty('--rv-i', step);
  el.classList.replace('rv', 'rv-in');
  setTimeout(() => { el.classList.remove('rv-in'); el.style.removeProperty('--rv-i'); }, REVEAL_MS + step * STEP_MS + 100);
}

function onIntersect(entries) {
  const els = [];
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    io.unobserve(e.target);
    els.push(...(groups.get(e.target) || []));
    groups.delete(e.target);
  }
  const steps = staggerSteps(els.map((el) => el.parentElement));
  els.forEach((el, i) => show(el, steps[i]));
}

function pruneGroups() {
  for (const t of groups.keys()) if (!t.isConnected) { io.unobserve(t); groups.delete(t); }
}

function revealAll() {
  document.querySelectorAll('.rv').forEach((el) => el.classList.remove('rv'));
  for (const t of groups.keys()) io?.unobserve(t);
  groups.clear();
}

// ---------------------------------------------------------------------------

export function initMotion() {
  const root = document.documentElement;
  const main = document.getElementById('main');
  const hasIO = 'IntersectionObserver' in window;
  // Crawlers and other robots always get the plain page
  const robot = navigator.webdriver || /bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent);
  const setOK = () => root.classList.toggle('motion-ok', hasIO && !robot && motionOK());
  setOK();
  mq?.addEventListener?.('change', () => { setOK(); if (!motionOK()) revealAll(); });

  if (hasIO) compactHeader();
  if (hasIO && !robot) io = new IntersectionObserver(onIntersect, { rootMargin: '0px 0px -24px 0px' });

  // Indicators
  if ('ResizeObserver' in window) ro = new ResizeObserver((entries) => entries.forEach((e) => place(e.target, false)));
  const tabbar = document.querySelector('.tabbar');
  if (tabbar) {
    addHost(tabbar);
    new MutationObserver(() => place(tabbar, true)).observe(tabbar, { subtree: true, attributeFilter: ['aria-current'] });
  }
  document.fonts?.ready.then(() => hosts.forEach((h) => place(h, false)));

  // New page content (a page mount, data arriving): reveal candidates and category strips
  const onMain = (records) => {
    let added = false;
    const moved = new Set();
    for (const r of records) {
      if (r.type === 'attributes') {
        const host = r.target.closest('.catbar__list');
        if (host) moved.add(host);
      } else if (r.addedNodes.length) added = true;
    }
    if (added) {
      pruneHosts();
      if (io) { pruneGroups(); scan(main); }
      main.querySelectorAll('.catbar__list').forEach((h) => (hosts.has(h) ? moved.add(h) : addHost(h)));
    }
    moved.forEach((h) => place(h, true));
  };
  if (main) {
    new MutationObserver(onMain).observe(main, { childList: true, subtree: true, attributeFilter: ['aria-current'] });
    if (io) scan(main);
    main.querySelectorAll('.catbar__list').forEach(addHost);
  }

  document.addEventListener('focusin', (e) => {
    for (let el = e.target.closest?.('.rv'); el; el = el.parentElement?.closest('.rv')) el.classList.remove('rv');
  });
  document.addEventListener('touchstart', () => {}, { passive: true });
}
