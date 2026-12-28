/**
 * KapitBiz admin dashboard.
 * Nothing here is secret: the page itself is public code. What protects your data is
 * Supabase Auth + Row Level Security — without logging in as a user listed in
 * public.admins, every read of private data and every write is refused by the database.
 */
import { config, isConfigured } from '../config.js';
import { sb, must } from './sb.js';
import { html, mount, toast, errorBox, pageHead, icon } from './ui.js';
import { logoMark } from '../components/layout.js';
import { countDue } from './due.js';
import { hasUnsaved, okToLeave } from './unsaved.js';

const views = {
  '': () => import('./views/dashboard.js'),
  listings: () => import('./views/listings.js'),
  edit: () => import('./views/edit.js'),
  expiring: () => import('./views/expiring.js'),
  payments: () => import('./views/payments.js'),
  locations: () => import('./views/locations.js'),
  categories: () => import('./views/categories.js'),
  packages: () => import('./views/packages.js'),
  settings: () => import('./views/settings.js'),
};

// Everyday pages, then the ones you set up once. [address, name, icon]
const DAILY = [
  ['#/', 'Dashboard', 'house'], ['#/listings', 'Listings', 'store'],
  ['#/expiring', 'Expiring', 'clock'], ['#/payments', 'Payments', 'wallet'],
];
const SETUP = [
  ['#/packages', 'Packages', 'package'], ['#/categories', 'Categories', 'tag'],
  ['#/locations', 'Locations', 'map-pin'], ['#/settings', 'Settings', 'settings'],
];
const ADD = '#/listings/new';

const app = document.getElementById('admin-app');
for (const [k, v] of Object.entries(config.colors)) {
  document.documentElement.style.setProperty(`--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, v);
}

let currentUser = null;

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  const query = new URLSearchParams(location.hash.split('?')[1] || '');
  if (parts[0] === 'listings' && parts[1]) return { view: 'edit', params: { id: parts[1] === 'new' ? null : parts[1] }, query };
  return { view: parts[0] || '', params: {}, query };
}

function brand() {
  const b = config.brand;
  return b.logoUrl ? html`<img src="${b.logoUrl}" alt="${b.name}" width="140" height="32">`
    : html`${logoMark()}<span class="brand__name">${b.wordmark.first}<em>${b.wordmark.second}</em></span>`;
}

const navLink = ([href, label, name]) => html`<a href="${href}" data-nav>${icon(name)}<span>${label}</span>${href === '#/expiring'
  ? html`<span class="count" data-due hidden></span>` : ''}</a>`;
const navList = (items) => items.map((it) => html`<li>${navLink(it)}</li>`);

/** The frame around every page: side menu on a computer; top bar, bottom menu and "More" on a phone. */
function shell() {
  mount(app, html`
    <button type="button" class="skip-link" id="skip">Skip to the page</button>
    <div class="shell">
      <aside class="side">
        <a class="brand" href="#/" aria-label="${config.brand.name} admin dashboard">${brand()}</a>
        <a class="btn btn-accent side__add" href="${ADD}" data-nav>${icon('plus')}Add business</a>
        <nav class="admin-nav" aria-label="Admin"><ul>${navList(DAILY)}</ul>
          <p class="side__group" id="nav-setup">Setup</p><ul aria-labelledby="nav-setup">${navList(SETUP)}</ul></nav>
        <div class="side__foot">
          <a class="side__site" href="/" target="_blank" rel="noopener">${icon('external-link')}<span>View site</span></a>
          <div class="side__me"><span class="avatar" aria-hidden="true">${icon('user')}</span>
            <div><span class="side__mail">${currentUser.email}</span>
              <button class="linklike" type="button" id="sign-out" data-sign-out>Sign out</button></div></div>
        </div>
      </aside>
      <div class="stage">
        <div class="topbar"><a class="brand" href="#/" aria-label="${config.brand.name} admin dashboard">${brand()}</a>
          <a class="btn btn-glass btn-small" href="/" target="_blank" rel="noopener">View site ${icon('arrow-up-right')}</a></div>
        <main id="view" class="admin-main" tabindex="-1"></main>
      </div>
      <nav class="dock" aria-label="Quick menu">
        <a href="#/" data-nav>${icon('house')}<span>Home</span></a>
        <a href="#/listings" data-nav>${icon('store')}<span>Listings</span></a>
        <a class="dock__add" href="${ADD}" data-nav>${icon('plus')}<span class="sr-only">Add business</span></a>
        <a href="#/expiring" data-nav>${icon('clock')}<span>Expiring</span><span class="count" data-due hidden></span></a>
        <button type="button" id="more" aria-haspopup="dialog">${icon('menu')}<span>More</span></button>
      </nav>
      <dialog class="more" aria-label="More pages">
        <ul>${navList([DAILY[3], ...SETUP])}
          <li><button type="button" data-sign-out>${icon('log-out')}<span>Sign out</span></button></li></ul>
        <button type="button" class="btn btn-ghost btn-block" data-close>Close</button>
      </dialog>
    </div>`);
  showDue();
  const more = app.querySelector('.more');
  app.querySelector('#more').addEventListener('click', () => more.showModal());
  more.addEventListener('click', (e) => { if (e.target === more || e.target.closest('a, button')) more.close(); });
  app.querySelector('#skip').addEventListener('click', () => document.getElementById('view').focus());
  app.querySelectorAll('[data-sign-out]').forEach((b) => b.addEventListener('click', async () => {
    if (!(await okToLeave())) return;
    await sb.auth.signOut();
    location.hash = '#/';
  }));
}

/** The number next to Expiring: listings that expired lately or end within a week. */
async function showDue() {
  let n;
  try { n = await countDue(); } catch { return; }   // the page itself reports connection problems
  document.querySelectorAll('[data-due]').forEach((el) => {
    mount(el, html`${n}<span class="sr-only"> need renewing</span>`);
    el.hidden = !n;
  });
}

async function route() {
  if (!currentUser) return;
  const { view, params, query } = parseHash();
  const el = document.getElementById('view');
  if (!el) return;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const target = a.getAttribute('href').replace(/^#\/?/, '');
    const active = (view === 'edit' && !params.id && target === 'listings/new')
      || (view === 'edit' && params.id && target === 'listings')
      || (view !== 'edit' && target === view);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  // Browser tab: the page's name (views/edit.js then puts the listing's name in)
  const label = [...DAILY, ...SETUP].find(([href]) => href === `#/${view}`)?.[1];
  document.title = label ? `${label} | KapitBiz Admin` : 'KapitBiz Admin';
  // Every page draws into a box of its own. If you leave before it has loaded, its box is no longer on
  // the screen, so whatever arrives late can't replace the page you went to.
  const page = document.createElement('div');
  el.replaceChildren(page);
  mount(page, html`${pageHead(label || 'Listing')}<div class="sheet"><div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>Loading…</div></div>`);
  document.getElementById('more').classList.toggle('is-current', view === 'payments' || SETUP.some(([href]) => href === `#/${view}`));
  document.body.classList.toggle('is-form', view === 'edit');   // the Save bar takes the bottom menu's place
  try {
    const mod = await (views[view] || views[''])();
    await mod.default(page, { params, query, user: currentUser });
  } catch (err) {
    console.error(err);
    mount(page, html`${pageHead(label || 'Listing')}<div class="sheet">${errorBox(err)}</div>`);
  }
  if (page.isConnected) window.scrollTo(0, 0);
}

function loginView(message = '') {
  document.title = 'Sign in | KapitBiz Admin';
  mount(app, html`
    <div class="login">
      <div class="login-card">
        <p class="brand">${brand()}<span class="admin-tag">Admin</span></p>
        <h1>Sign in</h1>
        ${message ? html`<p class="notice">${message}</p>` : ''}
        <form id="login-form">
          <div class="field"><label class="field-label" for="email">Email</label>
            <input class="input" id="email" type="email" autocomplete="username" required></div>
          <div class="field"><label class="field-label" for="password">Password</label>
            <input class="input" id="password" type="password" autocomplete="current-password" required></div>
          <button class="btn btn-primary btn-block" type="submit">Sign in</button>
        </form>
        <p class="small"><button type="button" class="linklike" id="forgot">Forgot password?</button></p>
        <p class="muted small">This area is only for the site owner. Business owners: please <a href="/contact">contact us</a>.</p>
      </div>
    </div>`);
  app.querySelector('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Signing in…';
    const { error } = await sb.auth.signInWithPassword({
      email: app.querySelector('#email').value.trim(), password: app.querySelector('#password').value,
    });
    if (error) { btn.disabled = false; btn.textContent = 'Sign in'; toast('Wrong email or password.', 'error'); }
  });
  app.querySelector('#forgot').addEventListener('click', async () => {
    const email = app.querySelector('#email').value.trim();
    if (!email) { toast('Type your email first, then click "Forgot password?".', 'error'); return; }
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/admin/` });
    toast(error ? error.message : 'If that email is an admin account, a reset link was sent.', error ? 'error' : 'ok');
  });
}

function newPasswordView() {
  mount(app, html`<div class="login"><div class="login-card">
    <h1>Set a new password</h1>
    <form id="pw-form">
      <div class="field"><label class="field-label" for="pw">New password (at least 10 characters)</label>
        <input class="input" id="pw" type="password" minlength="10" autocomplete="new-password" required></div>
      <button class="btn btn-primary btn-block" type="submit">Save password</button>
    </form></div></div>`);
  app.querySelector('#pw-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: app.querySelector('#pw').value });
    if (error) { toast(error.message, 'error'); return; }
    toast('Password saved.');
    location.hash = '#/';
    sessionCheck = null;
    start();
  });
}

// supabase-js can report the same session more than once at startup; check each user once.
let sessionCheck = null;
function handleSession(session) {
  const key = session?.user?.id || 'none';
  if (sessionCheck?.key === key) return sessionCheck.promise;
  sessionCheck = { key, promise: onSession(session) };
  return sessionCheck.promise;
}

async function onSession(session) {
  if (!session?.user) { currentUser = null; loginView(); return; }
  // Being logged in is not enough: the account must be listed in public.admins.
  let isAdmin = false;
  try {
    const row = await must(sb.from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle());
    isAdmin = !!row;
  } catch (err) { console.error(err); }
  if (!isAdmin) {
    await sb.auth.signOut();
    currentUser = null;
    sessionCheck = null;
    loginView('This account is not an admin. Add it to the admins table first (see README, step 4).');
    return;
  }
  const first = !currentUser;
  currentUser = session.user;
  if (first) shell();
  route();
}

async function start() {
  if (!isConfigured() || !sb) {
    mount(app, html`<div class="login"><div class="login-card">
      <p class="brand">${brand()}<span class="admin-tag">Admin</span></p>
      <h1>Setup needed</h1>
      <p>Add your Supabase project URL and anon/publishable key to <code>public/assets/js/config.js</code>, then reload. See README, step 5.</p>
      <p class="muted small">The demo server (<code>npm run demo</code>) only previews the public site; the admin needs a real Supabase project.</p>
    </div></div>`);
    return;
  }
  const { data } = await sb.auth.getSession();
  await handleSession(data.session);
}

if (sb) {
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') { newPasswordView(); return; }
    // Defer: calling Supabase inside this callback can deadlock (supabase-js docs).
    if (event === 'SIGNED_IN' && !currentUser) setTimeout(() => handleSession(session), 0);
    if (event === 'SIGNED_OUT') { currentUser = null; sessionCheck = null; loginView(); }
  });
}

// Moving to another page. With unsaved typing on the screen, ask first (unsaved.js).
let here = location.hash;   // the address of the page on the screen
document.addEventListener('click', (e) => {
  const to = e.target.closest?.('a[href^="#/"]')?.getAttribute('href');
  if (!to || to === here || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !hasUnsaved()) return;
  e.preventDefault();
  // A moment later, so the phone's More menu has closed and the question is on top
  setTimeout(async () => { if (await okToLeave()) location.hash = to; });
}, true);
window.addEventListener('hashchange', async () => {
  if (currentUser && location.hash !== here && hasUnsaved()) {
    // The browser's Back button has already changed the address: put it back while asking
    history.pushState(null, '', here || '#/');
    if (await okToLeave()) history.back();   // comes through here again, now with nothing to lose
    return;
  }
  here = location.hash;
  route();
  if (currentUser) showDue();
});
window.addEventListener('beforeunload', (e) => {   // closing or reloading the tab: the browser asks in its own words
  if (hasUnsaved()) { e.preventDefault(); e.returnValue = true; }
});
window.addEventListener('kb:changed', showDue);   // sent after a renewal, save, hide or sample delete
start();
