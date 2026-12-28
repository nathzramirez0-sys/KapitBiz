// Router tests with a minimal stand-in for the browser (location, history, scrolling):
// a failing swap hook still draws the page, and back/forward and reload put the page back
// where it was scrolled. The real browser behaviour is checked in a browser as well.
import test from 'node:test';
import assert from 'node:assert/strict';

const on = {};
let scrolled = 0;
const loc = { origin: 'https://kapitbiz.test', pathname: '/', search: '', hash: '' };
const setUrl = (url) => {
  const u = new URL(url, loc.origin);
  Object.assign(loc, { pathname: u.pathname, search: u.search, hash: u.hash });
};
const entries = [{ state: null, url: '/' }];
let at = 0;
const hist = {
  scrollRestoration: 'auto',
  get state() { return entries[at].state; },
  pushState(state, _, url) { entries.splice(at + 1, Infinity, { state, url }); at += 1; setUrl(url); },
  replaceState(state, _, url = entries[at].url) { entries[at] = { state, url }; setUrl(url); },
};
const store = new Map();
Object.assign(globalThis, {
  window: globalThis,
  location: Object.defineProperty(loc, 'href', { get: () => loc.origin + loc.pathname + loc.search + loc.hash }),
  history: hist,
  document: { addEventListener() {} },
  addEventListener: (type, fn) => { (on[type] ||= []).push(fn); },
  scrollTo: (a, b) => { scrolled = typeof a === 'object' ? a.top : b; },
  sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
});
Object.defineProperty(globalThis, 'scrollY', { get: () => scrolled, configurable: true });

const { route, start, navigate } = await import('../public/assets/js/lib/router.js');
const tick = () => new Promise((r) => setTimeout(r, 0));
const drawn = [];
route('/', () => { drawn.push('/'); });
route('/b', () => { drawn.push('/b'); });
const back = () => { at -= 1; setUrl(entries[at].url); on.popstate.forEach((f) => f({})); };
const forward = () => { at += 1; setUrl(entries[at].url); on.popstate.forEach((f) => f({})); };

test('router: a swap hook that throws before drawing still draws the page', async () => {
  const quiet = console.error;
  console.error = () => {};
  let failed = false;   // only the first time (as if lib/motion.js broke once)
  try {
    await start(() => {}, { swap: (update) => { if (!failed) { failed = true; throw new Error('motion failed'); } update(false); } });
  } finally {
    console.error = quiet;
  }
  assert.deepEqual(drawn, ['/']);
  assert.equal(hist.scrollRestoration, 'manual');   // the router restores scroll positions itself
});

test('router: back and forward return to where each page was scrolled', async () => {
  scrolled = 1234;
  navigate('/b');
  await tick();
  assert.equal(drawn.at(-1), '/b');
  assert.equal(scrolled, 0);                         // a new page starts at the top
  scrolled = 300;
  back();
  await tick();
  assert.equal(loc.pathname, '/');
  assert.equal(scrolled, 1234);
  forward();
  await tick();
  assert.equal(loc.pathname, '/b');
  assert.equal(scrolled, 300);
});

test('router: closing something over the page (the photo viewer) with Back draws nothing again', async () => {
  const pages = drawn.length;
  scrolled = 150;
  hist.pushState({ ...hist.state, viewer: true }, '', loc.href);   // what photo-viewer.js does
  back();
  await tick();
  assert.equal(drawn.length, pages);
  assert.equal(loc.pathname, '/b');
  assert.equal(scrolled, 150);
  back();
  await tick();
  assert.equal(drawn.at(-1), '/', 'the next Back leaves the page as usual');
  forward();
  await tick();
});

test('router: the position of the page being unloaded is kept for a reload', () => {
  scrolled = 640;
  on.pagehide.forEach((f) => f({}));
  const left = JSON.parse(store.get('kb:scroll'));
  assert.equal(left.y, 640);
  assert.equal(left.id, hist.state.id);              // matched against history.state.id on the next load
});
