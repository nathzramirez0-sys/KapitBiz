// Packages, How it works / Contact, About, FAQ, Terms, Privacy
import { html, raw, mount } from '../lib/html.js';
import { getPackages } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t, tHtml, format } from '../i18n/index.js';
import { peso, telHref, mailHref, messengerHref, whatsappHref } from '../lib/format.js';
import { config } from '../config.js';
import { loading, errorState } from '../components/layout.js';

const main = () => document.getElementById('main');

export async function packagesPage({ signal }) {
  setPage({ title: t('packages.title'), description: t('packages.intro'), path: '/packages' });
  mount(main(), html`<div class="container page">
    <h1>${t('packages.title')}</h1>
    <p class="muted">${t('packages.intro')}</p>
    <div id="pkg">${loading()}</div>
    <p class="muted small">${t('packages.note', { methods: config.contact.paymentMethods })}</p>
  </div>`);
  const box = main().querySelector('#pkg');
  try {
    const pkgs = await getPackages();
    if (signal.aborted) return;
    if (!pkgs.length) { mount(box, html`<p>${t('packages.empty')}</p>`); return; }
    mount(box, html`<div class="pricing-grid">${pkgs.map((p) => html`
      <section class="price-card${p.is_highlighted ? ' price-card-highlight' : ''}" aria-labelledby="pkg-${p.code}">
        ${p.is_highlighted ? html`<p class="badge badge-featured">${t('packages.popular')}</p>` : ''}
        <h2 id="pkg-${p.code}">${p.name}</h2>
        <p class="price">${Number(p.price_php) === 0 ? t('packages.free') : peso(p.price_php)}
          ${Number(p.price_php) > 0 ? html`<span class="price-period">${p.period_label}</span>` : ''}</p>
        ${p.description ? html`<p class="muted">${p.description}</p>` : ''}
        <ul class="check-list">
          ${(p.features || []).map((f) => html`<li>${f}</li>`)}
          <li>${p.photo_limit === 1 ? t('packages.photo') : t('packages.photos', { count: p.photo_limit })}</li>
        </ul>
        <a class="btn ${p.is_highlighted ? 'btn-accent' : 'btn-primary'} btn-block" href="/contact?package=${encodeURIComponent(p.code)}">${t('packages.cta')}</a>
      </section>`)}</div>`);
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    mount(box, errorState('pkg-retry'));
    box.querySelector('#pkg-retry').addEventListener('click', () => packagesPage({ signal }));
  }
}

export function contactPage() {
  const c = config.contact;
  setPage({ title: t('contact.title'), description: t('contact.intro'), path: '/contact' });
  const msg = messengerHref(c.messengerUsername);
  const tel = telHref(c.phone);
  const mail = mailHref(c.email);
  const wa = whatsappHref(c.whatsapp);
  const steps = t('contact.steps');
  mount(main(), html`<div class="container page narrow">
    <h1>${t('contact.title')}</h1>
    <p class="lead">${t('contact.intro')}</p>

    <section class="panel" aria-labelledby="reach">
      <h2 id="reach">${t('contact.reachTitle')}</h2>
      <p class="muted">${t('contact.reachText', { hours: c.responseHours })}</p>
      <div class="contact-buttons">
        ${msg ? html`<a class="btn btn-primary btn-block" href="${msg}" target="_blank" rel="noopener">💬 ${t('contact.messenger')}</a>` : ''}
        ${tel ? html`<a class="btn btn-ghost btn-block" href="${tel}">📞 ${t('contact.call', { phone: c.phone })}</a>` : ''}
        ${wa ? html`<a class="btn btn-ghost btn-block" href="${wa}" target="_blank" rel="noopener">🟢 ${t('contact.whatsapp')}</a>` : ''}
        ${mail ? html`<a class="btn btn-ghost btn-block" href="${mail}">✉️ ${t('contact.email', { email: c.email })}</a>` : ''}
      </div>
    </section>

    <section class="section" aria-labelledby="steps">
      <h2 id="steps">${t('contact.stepsTitle')}</h2>
      <ol class="steps">${steps.map((s) => html`<li><h3>${s.title}</h3><p>${format(s.text, { methods: c.paymentMethods })}</p></li>`)}</ol>
    </section>

    <section class="panel" aria-labelledby="prep">
      <h2 id="prep">${t('contact.prepareTitle')}</h2>
      <ul class="check-list">${t('contact.prepare').map((p) => html`<li>${p}</li>`)}</ul>
      <p class="muted small">${t('contact.consentNote')}</p>
    </section>
  </div>`);
}

function richPage(key, path) {
  setPage({ title: t(`pages.${key}.title`), description: t(`pages.${key}.description`), path });
  mount(main(), html`<div class="container page narrow prose">
    <h1>${t(`pages.${key}.title`)}</h1>
    ${raw(tHtml(`pages.${key}.html`))}
  </div>`);
}

export const aboutPage = () => richPage('about', '/about');
export const termsPage = () => richPage('terms', '/terms');
export const privacyPage = () => richPage('privacy', '/privacy');

export function faqPage() {
  setPage({ title: t('pages.faq.title'), description: t('pages.faq.description'), path: '/faq' });
  const items = t('pages.faq.items');
  mount(main(), html`<div class="container page narrow">
    <h1>${t('pages.faq.title')}</h1>
    <div class="faq">${items.map((it) => html`<details class="faq-item">
      <summary>${format(it.q)}</summary><div class="prose">${raw(format(it.a, {}, true))}</div></details>`)}</div>
  </div>`);
  // FAQ structured data
  const ld = document.createElement('script');
  ld.type = 'application/ld+json'; ld.id = 'ld-json';
  document.getElementById('ld-json')?.remove();
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: items.map((it) => ({ '@type': 'Question', name: format(it.q),
      acceptedAnswer: { '@type': 'Answer', text: format(it.a).replace(/<[^>]+>/g, '') } })),
  });
  document.head.appendChild(ld);
}
