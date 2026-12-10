// Header, footer, phone tab bar and shared page pieces.
import { config } from '../config.js';
import { html, raw, safeUrl } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { telHref, mailHref, messengerHref } from '../lib/format.js';
import { icon } from './icons.js';

/** The old text wordmark. Still used by the admin dashboard (base.css/admin.css styles). */
export function wordmark() {
  const b = config.brand;
  if (b.logoUrl) return html`<img src="${b.logoUrl}" alt="${b.name}" class="logo-img" width="140" height="32">`;
  return html`<span class="wordmark" aria-label="${b.name}"><span>${b.wordmark.first}</span><strong>${b.wordmark.second}</strong></span>`;
}

/** Public-site brand link: linked-rings mark + "Kapit" "Biz" (or the logo image from config). */
export function brand() {
  const b = config.brand;
  if (b.logoUrl) {
    return html`<a class="brand" href="/"><img class="brand__logo" src="${b.logoUrl}" alt="${t('a11y.homeLink')}" width="140" height="32"></a>`;
  }
  return html`<a class="brand" href="/" aria-label="${t('a11y.homeLink')}">
    <span class="brand__mark" aria-hidden="true"></span>
    <span>${b.wordmark.first}<span class="brand__biz">${b.wordmark.second}</span></span>
  </a>`;
}

const NAV = [
  ['/directory', 'nav.directory'],
  ['/packages', 'nav.packages'],
  ['/contact', 'nav.howItWorks'],
  ['/about', 'nav.about'],
];

const TABS = [
  ['/', 'nav.home', 'house'],
  ['/directory', 'nav.directory', 'layout-grid'],
  ['/packages', 'nav.packages', 'package'],
  ['/contact', 'nav.howItWorks', 'circle-help'],
  ['/about', 'nav.about', 'info'],
];

export function header() {
  return html`
    <a class="skip-link" href="#main">${t('a11y.skipToContent')}</a>
    <header class="header">
      <div class="container header__inner">
        ${brand()}
        <nav class="nav" aria-label="${t('a11y.mainNav')}">
          ${NAV.map(([href, key]) => html`<a href="${href}" data-nav>${t(key)}</a>`)}
        </nav>
        <a class="btn btn--light header__cta" href="/contact">${t('nav.listYourBusiness')}${icon('arrow-right')}</a>
      </div>
    </header>`;
}

/** Phone tab bar (hidden from 960px, and on routes without body.has-tabbar). */
export function tabBar() {
  return html`
    <nav class="float-bar tabbar" aria-label="${t('a11y.quickNav')}">
      <ul class="list-reset tabbar__list">
        ${TABS.map(([href, key, ic]) => html`<li><a class="tab" href="${href}" data-nav><span class="tab__icon">${icon(ic)}</span>${t(key)}</a></li>`)}
      </ul>
    </nav>`;
}

export function footer() {
  const c = config.contact;
  const tel = telHref(c.phone);
  const mail = mailHref(c.email);
  const msg = messengerHref(c.messengerUsername);
  const fb = safeUrl(c.facebookPageUrl);
  return html`
    <footer class="footer">
      <div class="container">
        <div class="footer__grid">
          <div>
            ${brand()}
            <p class="footer__tagline">${config.brand.tagline}</p>
          </div>
          <div class="footer__cols">
            <div>
              <h2 class="footer__h">${t('footer.contactTitle')}</h2>
              <ul class="list-reset footer__links">
                ${msg ? html`<li><a href="${msg}" rel="noopener" target="_blank">${icon('message-circle')}${t('footer.messenger')}</a></li>` : ''}
                ${tel ? html`<li><a href="${tel}">${icon('phone')}${c.phone}</a></li>` : ''}
                ${mail ? html`<li><a href="${mail}">${icon('mail')}${c.email}</a></li>` : ''}
                ${fb ? html`<li><a href="${fb}" rel="noopener" target="_blank">${icon('facebook')}${t('footer.facebook')}</a></li>` : ''}
              </ul>
            </div>
            <nav aria-label="${t('a11y.footerNav')}">
              <h2 class="footer__h">${t('footer.linksTitle')}</h2>
              <ul class="list-reset footer__links">
                <li><a href="/packages" data-nav>${t('nav.packages')}</a></li>
                <li><a href="/contact" data-nav>${t('nav.howItWorks')}</a></li>
                <li><a href="/faq" data-nav>${t('nav.faq')}</a></li>
                <li><a href="/terms" data-nav>${t('footer.terms')}</a></li>
                <li><a href="/privacy" data-nav>${t('footer.privacy')}</a></li>
              </ul>
            </nav>
          </div>
        </div>
        <div class="footer__bottom">
          <span>${t('footer.rights', { year: new Date().getFullYear() })}</span>
          <a href="#main">${t('footer.backToTop')}${icon('arrow-up-right')}</a>
        </div>
      </div>
      <p class="footer__mark" aria-hidden="true">${config.brand.name}</p>
    </footer>
    ${tabBar()}`;
}

/**
 * Page chrome for the current route, as classes (so padding never leaks between routes):
 *   tabbar -> body.has-tabbar: phone tab bar shown, page bottom kept clear of it
 *   dock   -> body.has-dock:   a page-owned Call/Message dock (.float-bar.dock) replaces the tab bar
 *   catbar -> html.has-catbar: sticky category strip under the header (scroll padding)
 * app.js sets this per route; a page may call it again (e.g. a business with no Call or chat
 * shows the tab bar instead of an empty dock).
 */
export function setChrome({ tabbar = false, dock = false, catbar = false } = {}) {
  document.body.classList.toggle('has-tabbar', tabbar);
  document.body.classList.toggle('has-dock', dock);
  document.documentElement.classList.toggle('has-catbar', catbar);
}

// Alternative paths of the same pages, so their nav item is marked too.
const NAV_ALIASES = { '/search': '/directory', '/pricing': '/packages', '/how-it-works': '/contact' };

/** aria-current="page" on the header nav, tab bar and footer links of the current page. */
export function markActiveNav(path) {
  const clean = path.replace(/\/+$/, '') || '/';
  const current = NAV_ALIASES[clean] || clean;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const href = a.getAttribute('href');
    const active = href === '/' ? current === '/' : (current === href || current.startsWith(`${href}/`));
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

/** Breadcrumb trail (.crumbs: light by default, dark inside .biz-hero). The last item is the current page. */
export function breadcrumb(items) {
  return html`<nav class="crumbs" aria-label="${t('a11y.breadcrumb')}"><ol>
    ${items.map((it, i) => (i === items.length - 1
      ? html`<li><span aria-current="page">${it.label}</span></li>`
      : html`<li><a href="${it.href}">${i === 0 && it.href === '/' ? icon('house') : ''}${it.label}</a></li>`))}
  </ol></nav>`;
}

export function loading() {
  return html`<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>${t('a11y.loading')}</div>`;
}

// level 1 when the state is the whole page (every page needs exactly one h1), 2 inside a page.
const stateHeading = (text, level) => (level === 1 ? html`<h1>${text}</h1>` : html`<h2>${text}</h2>`);

export function errorState(onRetryId = 'retry', { level = 2 } = {}) {
  return html`<div class="empty-state" role="alert">
    <span class="empty-icon">${icon('circle-alert')}</span>
    ${stateHeading(t('common.errorTitle'), level)}<p>${t('common.errorBody')}</p>
    <button class="btn" type="button" id="${onRetryId}">${t('common.retry')}</button></div>`;
}

export function emptyState(title, text, extra = '', { level = 2, iconName = 'search' } = {}) {
  return html`<div class="empty-state"><span class="empty-icon">${icon(iconName)}</span>${stateHeading(title, level)}<p>${text}</p>${extra}</div>`;
}

export function pageShell(inner) {
  return html`<div class="container page">${inner}</div>`;
}

export { raw };
