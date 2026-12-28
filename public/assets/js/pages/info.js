// Packages, How it works / Contact, About, FAQ, Terms, Privacy.
// Every page opens with the same light page header (eyebrow + h1 + lead). Plans and prices
// come only from the packages table; nothing here invents a price, plan or claim.
import { html, raw, mount } from '../lib/html.js';
import { getPackages, rpc } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t, td, tHtml, format, lang } from '../i18n/index.js';
import { peso, telHref, mailHref, messengerHref, whatsappHref } from '../lib/format.js';
import { config, contactIsSample } from '../config.js';
import { errorState, emptyState, skeleton, skLine, skBox, times } from '../components/layout.js';
import { icon } from '../components/icons.js';

const main = () => document.getElementById('main');

/** Light page header shared by the info pages (and the 404 page). */
export function pageHead({ eyebrow, title, lead, narrow = false }) {
  return html`<div class="info-head">
    <div class="container${narrow ? ' narrow' : ''}">
      ${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ''}
      <h1 class="info-head__title">${title}</h1>
      ${lead ? html`<p class="info-head__lead">${lead}</p>` : ''}
    </div>
  </div>`;
}

/** Panel heading with an icon tile (same pattern as the business page panels). */
const panelHead = (id, iconName, title) => html`
  <div class="panel__head">
    <span class="panel__icon" aria-hidden="true">${icon(iconName)}</span>
    <h2 class="panel__title" id="${id}">${title}</h2>
  </div>`;

/** Check list (plan features, what to prepare). */
const checkList = (items, cls = '') => html`<ul class="list-reset info-checks${cls ? ` ${cls}` : ''}">
  ${items.map((text) => html`<li><span class="info-checks__icon" aria-hidden="true">${icon('check')}</span><span>${text}</span></li>`)}
</ul>`;

/** "Own a business? / Still have a question?" note at the end of a page. */
const endNote = ({ iconName, tone = 'tone-brand', title, text, href, link, cls = '' }) => html`
  <div class="panel owner info-end${cls ? ` ${cls}` : ''}">
    <span class="squircle squircle--md ${tone}" aria-hidden="true">${icon(iconName)}</span>
    <p class="owner__text"><strong>${title}</strong>${text}</p>
    <a class="link-arrow" href="${href}">${link}${icon('arrow-right')}</a>
  </div>`;

const newTab = () => html`<span class="sr-only"> ${t('contact.newTab')}</span>`;

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------

// The Featured package (allows_featured in the packages table) shows the same sparkles as the
// Featured badge. The 'featured' code is only a fallback for a row without that column.
const isFeaturedPlan = (p) => (p.allows_featured == null ? p.code === 'featured' : p.allows_featured === true);

function planCard(p) {
  const price = Number(p.price_php) || 0;
  const featured = isFeaturedPlan(p);
  const photos = Number(p.photo_limit) || 0;
  const features = [
    ...(Array.isArray(p.features) ? p.features.map(td) : []),
    photos > 0 && (photos === 1 ? t('packages.photo') : t('packages.photos', { count: photos })),
  ].filter(Boolean);
  return html`<li class="plan${p.is_highlighted ? ' plan--highlight' : ''}">
    <div class="plan__top">
      <span class="squircle squircle--sm ${featured ? 'plan__icon--featured' : 'tone-brand'}" aria-hidden="true">${icon(featured ? 'sparkles' : price ? 'package' : 'store')}</span>
      <h2 class="plan__name">${td(p.name)}</h2>
      ${p.is_highlighted ? html`<span class="plan__flag">${icon('badge-check')}${t('packages.highlight')}</span>` : ''}
    </div>
    <p class="plan__price"><span class="plan__amount">${peso(price)}</span>${p.period_label ? html` <span class="plan__period">${td(p.period_label)}</span>` : ''}</p>
    ${p.description ? html`<p class="plan__desc">${td(p.description)}</p>` : ''}
    ${checkList(features, 'plan__features')}
    <a class="btn btn--lg btn--block plan__cta${p.is_highlighted ? ' btn--primary' : ''}" href="/contact?package=${encodeURIComponent(p.code)}">${t('packages.cta')}<span class="sr-only"> ${t('packages.ctaContext', { name: td(p.name) })}</span>${icon('arrow-right')}</a>
  </li>`;
}

/** Stand-in for a plan card while the packages load (the starting data has two plans). */
const planSkeleton = () => html`<li class="plan">
  <div class="plan__top">${skBox('squircle squircle--sm')}${skLine('plan__name', 40)}</div>
  <div class="plan__price">${skLine('plan__amount', 50)}</div>
  <div class="plan__desc">${skLine('', 100)}${skLine('sk-phone', 60)}</div>
  <ul class="list-reset info-checks plan__features">${times(6, () => html`<li>${skBox('info-checks__icon')}${skLine('', 70)}</li>`)}
    <li class="sk-phone">${skLine('', 50)}</li></ul>
  ${skBox('btn btn--lg btn--block plan__cta')}
</li>`;
const PLAN_PLACEHOLDERS = 2;

/** The live page behind "See an example page": the first listing with photos, else the first one
 *  (featured listings come first). null: nothing is listed yet, or it did not come in 2 seconds:
 *  the prices do not wait for it any longer. */
async function exampleListing(signal) {
  try {
    const rows = await Promise.race([
      rpc('search_businesses', { p_limit: 12 }, { signal }),
      new Promise((ok) => { setTimeout(ok, 2000, []); }),
    ]);
    return rows.find((b) => b.thumb_path) || rows[0] || null;
  } catch { return null; }
}

async function loadPlans(box, signal) {
  mount(box, skeleton(html`<ul class="list-reset plans">${times(PLAN_PLACEHOLDERS, planSkeleton)}</ul>
    <div class="panel owner info-end info-example">${skBox('squircle squircle--md')}<div class="owner__text">${skLine('', 60)}${skLine('', 80)}</div>${skLine('link-arrow', 50)}</div>
    <p class="info-note sk-col">${skLine('', 80)}${skLine('sk-phone', 40)}</p>`));
  try {
    const [pkgs, example] = await Promise.all([getPackages(), exampleListing(signal)]);
    if (signal.aborted) return;
    if (!pkgs.length) {
      mount(box, emptyState(t('packages.emptyTitle'), t('packages.empty'),
        html`<p><a class="btn btn--dark" href="/contact">${icon('message-circle')}${t('packages.emptyCta')}</a></p>`, { iconName: 'package' }));
      return;
    }
    mount(box, html`<ul class="list-reset plans">${pkgs.map(planCard)}</ul>
      ${example ? endNote({ iconName: 'store', cls: 'info-example', title: t('packages.exampleTitle'), text: t('packages.exampleText'),
        href: `/b/${encodeURIComponent(example.slug)}`, link: t('packages.exampleLink') }) : ''}
      <p class="info-note">${icon('info')}<span>${t('packages.note', { methods: td(config.contact.paymentMethods) })}</span></p>`);
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    mount(box, errorState('pkg-retry'));
    box.querySelector('#pkg-retry').addEventListener('click', () => loadPlans(box, signal));
  }
}

export async function packagesPage({ signal }) {
  setPage({ title: t('packages.title'), description: t('packages.intro'), path: '/packages' });
  mount(main(), html`
    ${pageHead({ eyebrow: t('packages.eyebrow'), title: t('packages.title'), lead: t('packages.intro') })}
    <div class="container page info-body">
      <div id="pkg"></div>
      ${endNote({ iconName: 'message-circle', tone: 'tone-messenger', title: t('packages.helpTitle'), text: t('packages.helpText'),
        href: '/contact', link: t('packages.helpLink') })}
    </div>`);
  await loadPlans(main().querySelector('#pkg'), signal);
}

// ---------------------------------------------------------------------------
// How it works (contact)
// ---------------------------------------------------------------------------

export async function contactPage({ query, signal } = {}) {
  const c = config.contact;
  setPage({ title: t('contact.title'), description: t('contact.intro'), path: '/contact' });
  const msg = messengerHref(c.messengerUsername);
  const tel = telHref(c.phone);
  const wa = whatsappHref(c.whatsapp);
  const mail = mailHref(c.email);
  const steps = t('contact.steps');
  const buttons = [
    msg && html`<li><a class="btn btn--lg btn--primary" href="${msg}" target="_blank" rel="noopener">${icon('message-circle')}<span>${t('contact.messenger')}</span>${newTab()}</a></li>`,
    tel && html`<li><a class="btn btn--lg" href="${tel}">${icon('phone')}<span>${t('contact.call', { phone: c.phone })}</span></a></li>`,
    wa && html`<li><a class="btn btn--lg" href="${wa}" target="_blank" rel="noopener">${icon('message-square')}<span>${t('contact.whatsapp')}</span>${newTab()}</a></li>`,
    mail && html`<li><a class="btn btn--lg" href="${mail}">${icon('mail')}<span>${t('contact.email', { email: c.email })}</span></a></li>`,
  ].filter(Boolean);

  mount(main(), html`
    ${pageHead({ eyebrow: t('contact.eyebrow'), title: t('contact.title'), lead: t('contact.intro') })}
    <div class="container page info-body info-how">
      <section class="panel info-reach" aria-labelledby="reach">
        ${panelHead('reach', 'message-circle', t('contact.reachTitle'))}
        <p class="info-chosen" id="chosen" hidden></p>
        ${c.responseHours ? html`<p class="info-reach__hours">${icon('clock')}<span>${t('contact.reachText', { hours: td(c.responseHours) })}</span></p>` : ''}
        ${buttons.length ? html`<ul class="list-reset info-reach__btns">${buttons}</ul>` : ''}
      </section>

      <section class="panel info-steps-panel" aria-labelledby="steps">
        ${panelHead('steps', 'store', t('contact.stepsTitle'))}
        <ol class="list-reset info-steps">${(Array.isArray(steps) ? steps : []).map((s, i) => html`
          <li class="info-step">
            <span class="info-step__n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
            <div class="info-step__body">
              <h3 class="info-step__title">${s.title}</h3>
              <p class="info-step__text">${format(s.text, { methods: td(c.paymentMethods) })}</p>
            </div>
          </li>`)}</ol>
        <p class="info-links">
          <a class="link-arrow" href="/packages">${t('contact.packagesLink')}${icon('arrow-right')}</a>
          <a class="link-arrow" href="/faq">${t('contact.faqLink')}${icon('arrow-right')}</a>
        </p>
      </section>

      <section class="panel info-prep" aria-labelledby="prep">
        ${panelHead('prep', 'badge-check', t('contact.prepareTitle'))}
        ${checkList(t('contact.prepare'))}
        <p class="note info-prep__note">${icon('info')}<span>${t('contact.consentNote')}</span></p>
      </section>
    </div>`);

  // Came from a package card (/contact?package=basic): name the package, if it exists.
  const code = query?.get('package');
  if (!code) return;
  try {
    const pkg = (await getPackages()).find((p) => p.code === code);
    const box = main().querySelector('#chosen');
    if (signal?.aborted || !pkg || !box) return;
    mount(box, html`${icon('package')}<span>${t('contact.chosen', { name: td(pkg.name) })}</span>`);
    box.hidden = false;
  } catch { /* optional hint only */ }
}

// ---------------------------------------------------------------------------
// About, Terms, Privacy (long text from the language file)
// ---------------------------------------------------------------------------

function richPage(key, path, extra = '', { vars = {}, notice = '', textLang = lang } = {}) {
  setPage({ title: t(`pages.${key}.title`), description: t(`pages.${key}.description`), path });
  mount(main(), html`
    ${pageHead({ eyebrow: t(`pages.${key}.eyebrow`), title: t(`pages.${key}.title`), lead: t(`pages.${key}.lead`), narrow: true })}
    <div class="container page narrow info-body">
      <div class="info-doc prose"${textLang === lang ? '' : html` lang="${textLang}"`}>${notice}${raw(tHtml(`pages.${key}.html`, vars))}</div>
      ${extra}
    </div>`);
}

export const aboutPage = () => richPage('about', '/about', endNote({
  iconName: 'store', title: t('pages.about.ownerTitle'), text: t('pages.about.ownerText'), href: '/contact', link: t('pages.about.ownerLink'),
}));

// Terms and Privacy name who runs the site and how to reach them, from config.contact
// (escaped by tHtml). While those are still the sample values, a short note says so.
const legalVars = () => {
  const c = config.contact;
  return { owner: c.ownerName, address: c.address || t('pages.legalNoAddress'), phone: c.phone, payments: c.paymentMethods };
};
const legalPage = (key, path) => richPage(key, path, '', {
  vars: legalVars(),
  notice: html`${t('pages.englishOnly') ? html`<p class="notice" lang="${lang}">${raw(tHtml('pages.englishOnly'))}</p>` : ''}
    ${contactIsSample() ? html`<p class="notice" lang="${lang}">${raw(tHtml('pages.legalDraft'))}</p>` : ''}`,
  textLang: 'en',   // for now the same English text in every language
});
export const termsPage = () => legalPage('terms', '/terms');
export const privacyPage = () => legalPage('privacy', '/privacy');

// ---------------------------------------------------------------------------
// FAQ: details/summary accordion + FAQPage structured data
// ---------------------------------------------------------------------------

export function faqPage() {
  const items = t('pages.faq.items');
  const list = Array.isArray(items) ? items : [];
  setPage({
    title: t('pages.faq.title'), description: t('pages.faq.description'), path: '/faq',
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: list.map((it) => ({ '@type': 'Question', name: format(it.q),
        acceptedAnswer: { '@type': 'Answer', text: format(it.a).replace(/<[^>]+>/g, '') } })),
    },
  });
  mount(main(), html`
    ${pageHead({ eyebrow: t('pages.faq.eyebrow'), title: t('pages.faq.title'), lead: t('pages.faq.lead'), narrow: true })}
    <div class="container page narrow info-body">
      <div class="info-faq">${list.map((it) => html`<details class="info-faq__item">
        <summary class="info-faq__q"><span class="info-faq__text">${format(it.q)}</span><span class="info-faq__marker" aria-hidden="true">${icon('plus')}</span></summary>
        <div class="info-faq__a prose">${raw(format(it.a, {}, true))}</div>
      </details>`)}</div>
      ${endNote({ iconName: 'message-circle', tone: 'tone-messenger', title: t('pages.faq.moreTitle'), text: t('pages.faq.moreText'),
        href: '/contact', link: t('pages.faq.moreLink') })}
    </div>`);
}
