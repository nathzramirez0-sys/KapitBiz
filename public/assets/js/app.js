// KapitBiz public website — entry point.
import { config, isConfigured } from './config.js';
import { html, mount } from './lib/html.js';
import { route, start } from './lib/router.js';
import { isDemo } from './lib/api.js';
import { t, lang, loadLanguage, chooseLanguage } from './i18n/index.js';
import { header, footer, markActiveNav, setChrome } from './components/layout.js';
import { listenForHearts } from './components/heart.js';
import { homePage } from './pages/home.js';
import { directoryPage } from './pages/directory.js';
import { businessPage } from './pages/business.js';
import { placePage } from './pages/place.js';
import { listenForLook } from './lib/look.js';
import { savedPage } from './pages/saved.js';
import { packagesPage, contactPage, aboutPage, faqPage, termsPage, privacyPage } from './pages/info.js';
import { notFoundPage } from './pages/notfound.js';

// Brand colors from config.js -> CSS variables
const cssVar = (k) => `--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
for (const [k, v] of Object.entries(config.colors)) document.documentElement.style.setProperty(cssVar(k), v);

// Each route sets its page chrome first (see setChrome in components/layout.js):
// the phone tab bar everywhere, except business pages, where the Call/Message dock replaces it;
// the sticky category strip on the directory (its category filter).
// The nav is marked right away too, so the tab bar does not point at the previous page while
// the new one loads (start() marks it again once the page is drawn).
const TABBAR = { tabbar: true };
const CATBAR = { tabbar: true, catbar: true };
const page = (handler, chrome = TABBAR) => (ctx) => { setChrome(chrome); markActiveNav(ctx.path); return handler(ctx); };

route('/', page(homePage));
route('/directory', page(directoryPage, CATBAR));
route('/search', page(directoryPage, CATBAR));
route('/b/:slug', page(businessPage, { dock: true }));
route('/packages', page(packagesPage));
route('/pricing', page(packagesPage));
route('/contact', page(contactPage));
route('/how-it-works', page(contactPage));
route('/about', page(aboutPage));
route('/faq', page(faqPage));
route('/terms', page(termsPage));
route('/privacy', page(privacyPage));
route('/saved', page(savedPage));
route('/404', page(notFoundPage));
route('/:area', page(placePage));
route('/:area/:city', page(placePage));
route('/:area/:city/:category', page(placePage));

let motion = null;

async function boot() {
  // The visitor's language first (nothing to load for English), then the page
  await loadLanguage();
  document.documentElement.lang = lang;

  mount(document.getElementById('site-header'), header());
  mount(document.getElementById('site-footer'), footer());
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-lang]');
    if (btn && btn.dataset.lang !== lang) chooseLanguage(btn.dataset.lang);
  });

  listenForHearts();
  listenForLook();

  // Motion (lib/motion.js: page cross-fades, compact header, nav indicators, reveal on scroll) is
  // optional: it loads on its own, so if it fails to load or to start, the site still works.
  // Until it is in, pages change without a transition. It needs the header and tab bar (above).
  import('./lib/motion.js').then((m) => {
    motion = m;
    m.initMotion();
  }).catch((err) => console.error(err));

  if (!isConfigured()) {
    const bar = document.getElementById('setup-banner');
    mount(bar, html`<p>${isDemo ? t('common.demoMode') : t('common.notConfigured')}</p>`);
    bar.hidden = false;
  }

  start((path) => {
    markActiveNav(path);
    // Move focus to the new page heading for screen-reader and keyboard users.
    const h1 = document.querySelector('#main h1');
    if (h1 && document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('#main')) {
      h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
  }, {
    // in-app page changes cross-fade (View Transitions, when motion is allowed)
    swap: (update, animate) => (motion ? motion.pageSwap(update, animate) : update(false)),
  });
}
boot();
