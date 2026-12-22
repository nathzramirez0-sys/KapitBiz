/**
 * KapitBiz admin dashboard.
 * Nothing here is secret: the page itself is public code. What protects your data is
 * Supabase Auth + Row Level Security — without logging in as a user listed in
 * public.admins, every read of private data and every write is refused by the database.
 */
import { config, isConfigured } from '../config.js';
import { sb, must } from './sb.js';
import { html, mount, toast, errorBox } from './ui.js';
import { wordmark } from '../components/layout.js';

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

const NAV = [
  ['#/', 'Dashboard'], ['#/listings', 'Listings'], ['#/listings/new', '+ Add'], ['#/expiring', 'Expiring'],
  ['#/payments', 'Payments'], ['#/locations', 'Locations'], ['#/categories', 'Categories'],
  ['#/packages', 'Packages'], ['#/settings', 'Settings'],
];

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

function shell() {
  mount(app, html`
    <header class="admin-bar">
      <a href="#/" class="brand-link">${wordmark()} <span class="admin-tag">Admin</span></a>
      <div class="admin-user">
        <span class="muted small">${currentUser.email}</span>
        <a class="btn btn-ghost btn-small" href="/" target="_blank" rel="noopener">View site</a>
        <button class="btn btn-ghost btn-small" type="button" id="sign-out">Sign out</button>
      </div>
    </header>
    <nav class="admin-nav" aria-label="Admin"><ul>${NAV.map(([href, label]) => html`<li><a href="${href}">${label}</a></li>`)}</ul></nav>
    <main id="view" class="admin-main" tabindex="-1"></main>`);
  app.querySelector('#sign-out').addEventListener('click', async () => { await sb.auth.signOut(); location.hash = '#/'; });
}

async function route() {
  if (!currentUser) return;
  const { view, params, query } = parseHash();
  const el = document.getElementById('view');
  if (!el) return;
  document.querySelectorAll('.admin-nav a').forEach((a) => {
    const target = a.getAttribute('href').replace(/^#\/?/, '');
    const active = (view === 'edit' && !params.id && target === 'listings/new')
      || (view === 'edit' && params.id && target === 'listings')
      || (view !== 'edit' && target === view);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  // Browser tab: the page's name (views/edit.js then puts the listing's name in)
  const label = NAV.find(([href]) => href === `#/${view}`)?.[1];
  document.title = label ? `${label} | KapitBiz Admin` : 'KapitBiz Admin';
  // Every page draws into a box of its own. If you leave before it has loaded, its box is no longer on
  // the screen, so whatever arrives late can't replace the page you went to.
  const page = document.createElement('div');
  el.replaceChildren(page);
  mount(page, html`<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>Loading…</div>`);
  try {
    const mod = await (views[view] || views[''])();
    await mod.default(page, { params, query, user: currentUser });
  } catch (err) {
    console.error(err);
    mount(page, errorBox(err));
  }
  if (page.isConnected) window.scrollTo(0, 0);
}

function loginView(message = '') {
  document.title = 'Sign in | KapitBiz Admin';
  mount(app, html`
    <div class="login">
      <div class="login-card">
        <p class="login-brand">${wordmark()} <span class="admin-tag">Admin</span></p>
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
      <p class="login-brand">${wordmark()} <span class="admin-tag">Admin</span></p>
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
window.addEventListener('hashchange', route);
start();
