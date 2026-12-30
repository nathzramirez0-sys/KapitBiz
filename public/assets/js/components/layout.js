// Header, footer, phone tab bar and shared page pieces.
import { config } from '../config.js';
import { html, raw, safeUrl } from '../lib/html.js';
import { t, td, lang, LANGUAGES, canChoose } from '../i18n/index.js';
import { telHref, mailHref, messengerHref } from '../lib/format.js';
import { icon } from './icons.js';
import { LOOKS, look, canChooseLook } from '../lib/look.js';

/**
 * The logo mark (two interlinked rings on the teal tile), inline so it stays crisp and needs no
 * request. Same drawing as /assets/img/logo-mark.svg, the source of truth (also favicon.svg); keep
 * them in step (tests/brand-seo.test.mjs compares them). The header, the footer and the home
 * page's "How it works" chat illustration each draw one, so every copy gets its own gradient and
 * mask ids: kb-mark1-…, kb-mark2-… in render order.
 */
let markCount = 0;
export function logoMark() {
  const id = `kb-mark${++markCount}-`;
  return html`<svg class="brand__logomark" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">
    <defs><linearGradient id="${id}g" x1=".05" y1="-.04" x2=".95" y2="1.04"><stop offset="0" stop-color="#2FC1C0"/><stop offset=".72" stop-color="#0B6B74"/></linearGradient>
    <mask id="${id}a" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><path fill="#fff" d="M0 0h32v32H0z"/><path d="M13.123 9.577A6.5 6.5 0 0 1 17.676 12.618" fill="none" stroke="#000" stroke-width="5.2"/></mask>
    <mask id="${id}b" maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32"><path fill="#fff" d="M0 0h32v32H0z"/><path d="M18.877 22.423A6.5 6.5 0 0 1 14.324 19.382" fill="none" stroke="#000" stroke-width="5.2"/></mask></defs>
    <rect width="32" height="32" rx="9" fill="url(#${id}g)"/><rect x=".5" y=".5" width="31" height="31" rx="8.5" fill="none" stroke="#fff" stroke-opacity=".12"/>
    <g fill="none" stroke-width="3"><circle cx="12.125" cy="16" r="6.5" stroke="#fff" mask="url(#${id}b)"/><circle cx="19.875" cy="16" r="6.5" stroke="#FBBF63" mask="url(#${id}a)"/></g>
  </svg>`;
}

/** Public-site brand link: linked-rings mark + "Kapit" "Biz" (or the logo image from config). */
export function brand() {
  const b = config.brand;
  if (b.logoUrl) {
    return html`<a class="brand" href="/"><img class="brand__logo" src="${b.logoUrl}" alt="${t('a11y.homeLink')}" width="140" height="32"></a>`;
  }
  return html`<a class="brand" href="/" aria-label="${t('a11y.homeLink')}">
    ${logoMark()}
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
  ['/contact', 'nav.tabHowItWorks', 'circle-help'],
  ['/saved', 'nav.saved', 'heart'],
];

/** The other language, named in that language. One tap switches (app.js handles data-lang). */
const langButton = () => canChoose && LANGUAGES.filter((l) => l.code !== lang).map((l) => html`
  <button class="header__lang" type="button" data-lang="${l.code}" lang="${l.code}" aria-label="${l.name}" title="${l.name}">${icon('globe')}${l.short}</button>`);

/** All languages, the current one marked. */
const langSwitch = () => canChoose && html`<div class="lang" role="group" aria-label="${t('a11y.language')}">${icon('globe')}
  ${LANGUAGES.map((l) => html`<button class="lang__btn" type="button" data-lang="${l.code}" lang="${l.code}" aria-pressed="${l.code === lang}">${l.name}</button>`)}
</div>`;

/** Colours: like the device, light or dark (lib/look.js). */
const lookSwitch = () => canChooseLook() && html`<div class="lang" role="group" aria-label="${t('footer.look')}">${icon('moon')}
  ${LOOKS.map((v) => html`<button class="lang__btn" type="button" data-look="${v}" aria-pressed="${v === look()}">${t(`footer.look${v[0].toUpperCase()}${v.slice(1)}`)}</button>`)}
</div>`;

export function header() {
  return html`
    <a class="skip-link" href="#main">${t('a11y.skipToContent')}</a>
    <header class="header">
      <div class="container header__inner">
        ${brand()}
        <nav class="nav" aria-label="${t('a11y.mainNav')}">
          ${NAV.map(([href, key]) => html`<a href="${href}" data-nav>${t(key)}</a>`)}
        </nav>
        <a class="header__saved" href="/saved" data-nav aria-label="${t('nav.saved')}" title="${t('nav.saved')}">${icon('heart')}</a>
        ${langButton()}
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
            <p class="footer__tagline">${td(config.brand.tagline)}</p>
          </div>
          <div class="footer__cols">
            <div>
              <h2 class="footer__h">${t('footer.contactTitle')}</h2>
              <ul class="list-reset footer__links">
                ${msg ? html`<li><a href="${msg}" rel="noopener" target="_blank">${icon('message-circle')}${t('footer.messenger')}<span class="sr-only"> ${t('business.newTab')}</span></a></li>` : ''}
                ${tel ? html`<li><a href="${tel}">${icon('phone')}${c.phone}</a></li>` : ''}
                ${mail ? html`<li><a href="${mail}">${icon('mail')}${c.email}</a></li>` : ''}
                ${fb ? html`<li><a href="${fb}" rel="noopener" target="_blank">${icon('facebook')}${t('footer.facebook')}<span class="sr-only"> ${t('business.newTab')}</span></a></li>` : ''}
              </ul>
            </div>
            <nav aria-label="${t('a11y.footerNav')}">
              <h2 class="footer__h">${t('footer.linksTitle')}</h2>
              <ul class="list-reset footer__links">
                <li><a href="/packages" data-nav>${t('nav.packages')}</a></li>
                <li><a href="/contact" data-nav>${t('nav.howItWorks')}</a></li>
                <li><a href="/about" data-nav>${t('nav.about')}</a></li>
                <li><a href="/saved" data-nav>${t('nav.saved')}</a></li>
                <li><a href="/faq" data-nav>${t('nav.faq')}</a></li>
                <li><a href="/terms" data-nav>${t('footer.terms')}</a></li>
                <li><a href="/privacy" data-nav>${t('footer.privacy')}</a></li>
              </ul>
            </nav>
          </div>
        </div>
        <div class="footer__bottom">
          <span>${t('footer.rights', { year: new Date().getFullYear() })}</span>
          <div class="footer__choices">${langSwitch()}${lookSwitch()}</div>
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

/**
 * Skeleton: grey shapes in the layout of what is loading, so nothing jumps when it arrives.
 * Screen readers hear "Loading…" once (role=status, aria-busy); the shapes are hidden from them.
 * Build the shapes with the real layout classes plus skLine() / skBox() (styles: site.css section 37).
 */
export function skeleton(shapes, cls = '') {
  return html`<div class="skeleton${cls ? ` ${cls}` : ''}" role="status" aria-busy="true"><span class="sr-only">${t('a11y.loading')}</span><div aria-hidden="true">${shapes}</div></div>`;
}
/**
 * A live region (aria-live) is only read out when its text changes while it is on the page, so
 * one that arrives with its text already in (built off the page, then moved in) stays silent.
 * speakLater(el), called in the same step that puts el on the page, hides el's text from screen
 * readers (aria-hidden) and puts it back as plain text ms later, by when the browser has passed
 * the empty region on to them (Chromium batches those updates for up to 350 ms): it is read out,
 * and nothing changes on screen. A newer text set meanwhile replaces both and is read out as usual.
 */
export function speakLater(el, ms = 500) {
  const text = el?.textContent;
  if (!text) return;
  const hush = document.createElement('span');
  hush.setAttribute('aria-hidden', 'true');
  hush.textContent = text;
  el.replaceChildren(hush);
  setTimeout(() => hush.replaceWith(text), ms);   // no-op once hush is off the page
}
/** One line of text in the style of cls (e.g. 'biz-card__title'), w = bar width in % (steps of 10). */
export const skLine = (cls = '', w = 70) => html`<span class="sk-t sk-w${w}${cls ? ` ${cls}` : ''}"></span>`;
/** A filled block with the size of cls (e.g. 'squircle', 'btn btn--lg'). */
export const skBox = (cls = '') => html`<span class="sk-box${cls ? ` ${cls}` : ''}"></span>`;
/** n copies of a shape. */
export const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));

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
