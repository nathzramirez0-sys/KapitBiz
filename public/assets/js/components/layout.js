// Header, footer and shared page pieces.
import { config } from '../config.js';
import { html, raw, safeUrl } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { telHref, mailHref, messengerHref } from '../lib/format.js';
import { icon } from './icons.js';

export function wordmark() {
  const b = config.brand;
  if (b.logoUrl) return html`<img src="${b.logoUrl}" alt="${b.name}" class="logo-img" width="140" height="32">`;
  return html`<span class="wordmark" aria-label="${b.name}"><span>${b.wordmark.first}</span><strong>${b.wordmark.second}</strong></span>`;
}

const NAV = [
  ['/directory', 'nav.directory'],
  ['/packages', 'nav.packages'],
  ['/contact', 'nav.howItWorks'],
  ['/about', 'nav.about'],
];

export function header() {
  return html`
    <a class="skip-link" href="#main">${t('a11y.skipToContent')}</a>
    <header class="site-header">
      <div class="container header-inner">
        <a href="/" class="brand-link">${wordmark()}</a>
        <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">
          <span class="menu-icon" aria-hidden="true"></span><span class="sr-only">${t('a11y.menu')}</span>
        </button>
        <nav id="site-nav" class="site-nav" aria-label="${t('a11y.mainNav')}">
          <ul>
            ${NAV.map(([href, key]) => html`<li><a href="${href}" data-nav>${t(key)}</a></li>`)}
            <li><a href="/contact" class="btn btn-accent btn-small">${t('nav.listYourBusiness')}</a></li>
          </ul>
        </nav>
      </div>
    </header>`;
}

export function footer() {
  const c = config.contact;
  const tel = telHref(c.phone);
  const mail = mailHref(c.email);
  const msg = messengerHref(c.messengerUsername);
  const fb = safeUrl(c.facebookPageUrl);
  return html`
    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <a href="/" class="brand-link">${wordmark()}</a>
          <p class="muted">${config.brand.tagline}</p>
        </div>
        <div>
          <h2 class="footer-title">${t('footer.contactTitle')}</h2>
          <ul class="footer-list">
            ${msg ? html`<li><a href="${msg}" rel="noopener" target="_blank">${icon('message')}Messenger</a></li>` : ''}
            ${tel ? html`<li><a href="${tel}">${icon('phone')}${c.phone}</a></li>` : ''}
            ${mail ? html`<li><a href="${mail}">${icon('mail')}${c.email}</a></li>` : ''}
            ${fb ? html`<li><a href="${fb}" rel="noopener" target="_blank">${icon('facebook')}Facebook</a></li>` : ''}
          </ul>
        </div>
        <div>
          <h2 class="footer-title">${t('footer.linksTitle')}</h2>
          <ul class="footer-list">
            <li><a href="/packages">${t('nav.packages')}</a></li>
            <li><a href="/contact">${t('nav.howItWorks')}</a></li>
            <li><a href="/faq">${t('nav.faq')}</a></li>
            <li><a href="/terms">${t('footer.terms')}</a></li>
            <li><a href="/privacy">${t('footer.privacy')}</a></li>
          </ul>
        </div>
      </div>
      <div class="container footer-bottom muted">${t('footer.rights', { year: new Date().getFullYear() })}</div>
    </footer>`;
}

export function initHeader(root) {
  const btn = root.querySelector('.menu-toggle');
  const nav = root.querySelector('#site-nav');
  const close = () => { btn.setAttribute('aria-expanded', 'false'); nav.classList.remove('open'); };
  btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
    btn.querySelector('.sr-only').textContent = open ? t('a11y.closeMenu') : t('a11y.menu');
  });
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

export function markActiveNav(path) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const active = path === a.getAttribute('href') || path.startsWith(`${a.getAttribute('href')}/`);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}

export function breadcrumb(items) {
  return html`<nav class="breadcrumb" aria-label="${t('a11y.breadcrumb')}"><ol>
    ${items.map((it, i) => (i === items.length - 1
      ? html`<li><span aria-current="page">${it.label}</span></li>`
      : html`<li><a href="${it.href}">${it.label}</a></li>`))}
  </ol></nav>`;
}

export function loading() {
  return html`<div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>${t('a11y.loading')}</div>`;
}

export function errorState(onRetryId = 'retry') {
  return html`<div class="empty-state" role="alert">
    <h2>${t('common.errorTitle')}</h2><p>${t('common.errorBody')}</p>
    <button class="btn" type="button" id="${onRetryId}">${t('common.retry')}</button></div>`;
}

export function emptyState(title, text, extra = '') {
  return html`<div class="empty-state"><span class="empty-icon">${icon('search')}</span><h2>${title}</h2><p>${text}</p>${extra}</div>`;
}

export function pageShell(inner) {
  return html`<div class="container page">${inner}</div>`;
}

export { raw };
