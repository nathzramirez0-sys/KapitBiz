// KapitBiz public website — entry point.
import { config, isConfigured } from './config.js';
import { html, mount } from './lib/html.js';
import { route, start } from './lib/router.js';
import { isDemo } from './lib/api.js';
import { t } from './i18n/index.js';
import { header, footer, initHeader, markActiveNav } from './components/layout.js';
import { homePage } from './pages/home.js';
import { directoryPage } from './pages/directory.js';
import { businessPage } from './pages/business.js';
import { placePage } from './pages/place.js';
import { packagesPage, contactPage, aboutPage, faqPage, termsPage, privacyPage } from './pages/info.js';
import { notFoundPage } from './pages/notfound.js';

// Brand colors from config.js -> CSS variables
const cssVar = (k) => `--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
for (const [k, v] of Object.entries(config.colors)) document.documentElement.style.setProperty(cssVar(k), v);
document.documentElement.lang = config.site.language === 'fil' ? 'fil' : 'en';

mount(document.getElementById('site-header'), header());
mount(document.getElementById('site-footer'), footer());
initHeader(document.getElementById('site-header'));

if (!isConfigured()) {
  const bar = document.getElementById('setup-banner');
  mount(bar, html`<p>${isDemo ? t('common.demoMode') : t('common.notConfigured')}</p>`);
  bar.hidden = false;
}

route('/', homePage);
route('/directory', directoryPage);
route('/search', directoryPage);
route('/b/:slug', businessPage);
route('/packages', packagesPage);
route('/pricing', packagesPage);
route('/contact', contactPage);
route('/how-it-works', contactPage);
route('/about', aboutPage);
route('/faq', faqPage);
route('/terms', termsPage);
route('/privacy', privacyPage);
route('/404', notFoundPage);
route('/:area', placePage);
route('/:area/:city', placePage);
route('/:area/:city/:category', placePage);

start((path) => {
  markActiveNav(path);
  // Move focus to the new page heading for screen-reader and keyboard users.
  const h1 = document.querySelector('#main h1');
  if (h1 && document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('#main')) {
    h1.setAttribute('tabindex', '-1');
    h1.focus({ preventScroll: true });
  }
});
