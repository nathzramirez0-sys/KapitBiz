// Business page (/b/<slug>): dark header with the contact actions, then the details on a light
// page (about, services, address, opening hours, owner note) and "More to explore".
// Everything shown comes from get_business(); a section is left out when its data is missing.
// Every database value goes through html`` (escaped); links from the database go through
// safeUrl() or the format.js helpers (tel:, m.me, wa.me, mailto:, Google Maps).
import { html, mount, safeUrl } from '../lib/html.js';
import { rpc, photoUrl } from '../lib/api.js';
import { setPage, absoluteUrl } from '../lib/seo.js';
import { t, td } from '../i18n/index.js';
import { telHref, whatsappHref, messengerHref, mailHref, mapHref, priceText } from '../lib/format.js';
import { countVisit } from '../lib/visits.js';
import { DAYS, rangesFor, formatRanges, hasHours, manilaNow } from '../lib/hours.js';
import { businessTitle, businessDescription, businessJsonLd, areaName } from '../lib/business-seo.js';
import { breadcrumb, errorState, emptyState, setChrome, skeleton, skLine, skBox, times } from '../components/layout.js';
import { statusPill, rowCard, directoryRowCard, newBadge } from '../components/card.js';
import { saveAction } from '../components/heart.js';
import { categoryLook } from '../components/categories.js';
import { openPhotos, canOpenPhotos } from '../components/photo-viewer.js';
import { mapBox, startMap } from '../components/map.js';
import { config } from '../config.js';
import { icon } from '../components/icons.js';

const RELATED_MAX = 5;

const panelHead = (id, iconName, title, extra = '') => html`
  <div class="panel__head">
    <span class="panel__icon" aria-hidden="true">${icon(iconName)}</span>
    <h2 class="panel__title" id="${id}">${title}</h2>
    ${extra}
  </div>`;

/** Opening hours, Monday to Sunday, today marked. Ranges never break inside (.hours__range). */
function hoursPanel(hours) {
  const today = DAYS[manilaNow(new Date(), config.site.timeZone).dayIndex];
  return html`
    <section class="panel" aria-labelledby="hours-title">
      ${panelHead('hours-title', 'clock', t('business.hoursTitle'), statusPill(hours))}
      <table class="hours">
        <caption class="sr-only">${t('business.hoursCaption')}</caption>
        <tbody>${DAYS.map((d) => {
          const ranges = formatRanges(rangesFor(hours, d)).map((r) => (r === '24h' ? t('business.open24') : r));
          const isToday = d === today;
          return html`<tr${isToday ? html` class="is-today" aria-current="date"` : ''}>
            <th scope="row">${t(`business.days.${d}`)}${isToday ? html`<span class="today">${t('business.today')}</span>` : ''}</th>
            <td>${ranges.length
              ? ranges.map((r) => html`<span class="hours__range">${r}</span>`)
              : html`<span class="hours__range hours__closed">${t('business.closed')}</span>`}</td>
          </tr>`;
        })}</tbody>
      </table>
      ${hours.note ? html`<p class="note note--owner">${icon('info')}<span>${hours.note}</span></p>` : ''}
      <p class="note">${icon('globe')}<span>${t('business.hoursNote')}</span></p>
    </section>`;
}

const PRICES_FIRST = 12;   // a longer list folds the rest away
const priceRow = (p) => html`<li><span>${p.name}</span><span class="prices__price">${priceText(p.price) || t('business.pricesAsk')}</span></li>`;
/** Price list (or menu). */
function pricesPanel(list) {
  const rest = list.length > PRICES_FIRST + 3 ? list.slice(PRICES_FIRST) : [];
  return html`
    <section class="panel" aria-labelledby="prices-title">
      ${panelHead('prices-title', 'shopping-bag', t('business.pricesTitle'))}
      <ul class="list-reset prices">${(rest.length ? list.slice(0, PRICES_FIRST) : list).map(priceRow)}</ul>
      ${rest.length ? html`<details class="prices__more"><summary>${t('business.pricesMore', { count: list.length })}${icon('chevron-down')}</summary>
        <ul class="list-reset prices">${rest.map(priceRow)}</ul></details>` : ''}
      <p class="note">${icon('info')}<span>${t('business.pricesNote')}</span></p>
    </section>`;
}

/** Photos, swipeable at every width. A tap opens the photo viewer (see drawBusiness); the links still work on their own. */
function gallery(photos) {
  return html`
    <div class="biz-gallery">
      <div class="gallery" role="region" aria-label="${t('business.photosTitle')}">
        ${photos.map((p, i) => html`<a class="gallery-item" href="${p.url}" target="_blank" rel="noopener">
          <img src="${p.url}" alt="${p.alt || t('a11y.photoNumber', { n: i + 1, total: photos.length })}"
            ${i === 0 ? html`fetchpriority="high"` : html`loading="lazy"`} decoding="async"
            width="${p.width || 1200}" height="${p.height || 800}"><span class="sr-only"> ${t('business.enlarge')}</span></a>`)}
      </div>
      ${photos.length > 1 ? html`<p class="gallery-hint">${icon('image')}${t('business.swipeHint', { count: photos.length })}</p>` : ''}
    </div>`;
}

/** No photos yet (desktop only): frosted category artwork and empty photo slots. */
function noPhotoCover(look, categoryName) {
  return html`
    <div class="biz-cover cover cover--frosted ${look.tone}" role="img" aria-label="${t('business.coverLabel', { category: categoryName })}">
      <span class="cover__rings"></span>
      ${icon(look.icon, 'cover__ghost')}
      <span class="cover__glass">${icon(look.icon)}</span>
      <span class="badge badge--glass biz-cover__note">${icon('image')}${t('business.noPhotos')}</span>
      <span class="biz-cover__slots" aria-hidden="true"><span>${icon('image')}</span><span>${icon('image')}</span><span>${icon('image')}</span></span>
    </div>`;
}

/** Skeleton while the listing loads: dark header (name, actions, photos) and the panels below. */
const panelSkeleton = (lines, cls = 'body-text') => html`<div class="panel">
  <div class="panel__head">${skBox('panel__icon')}${skLine('panel__title', 40)}</div>
  ${times(lines, (i) => skLine(cls, i === lines - 1 ? 60 : 100))}
</div>`;
const pageSkeleton = () => skeleton(html`
  <section class="biz-hero">
    <div class="mesh"></div><div class="gridlines"></div>
    <div class="container">
      <div class="crumbs"><ol><li>${skLine('sk-crumb', 100)}</li></ol></div>
      <div class="biz-hero__grid">
        <div class="biz-id">
          <div class="biz-id__badges">${skBox('badge sk-badge')}${skBox('badge sk-badge')}</div>
          <div class="biz-title">${skLine('', 80)}${skLine('', 50)}</div>
          <div class="biz-meta">${skLine('biz-meta__loc sk-meta', 100)}${skBox('status status--lg sk-status')}</div>
          <div class="actions">
            <div class="actions__main">${skBox('btn btn--lg')}${skBox('btn btn--lg')}</div>
            <ul class="list-reset actions__more">${times(6, () => html`<li>${skBox('act')}</li>`)}</ul>
          </div>
        </div>
        <div class="biz-gallery"><div class="gallery">${skBox('gallery-item')}${skBox('gallery-item')}</div>${skLine('gallery-hint', 30)}</div>
      </div>
    </div>
  </section>
  <div class="biz-body">
    <div class="container">
      <div class="biz-layout">
        <div class="stack">${panelSkeleton(4)}${panelSkeleton(2, 'sk-tags')}${panelSkeleton(3)}</div>
        <div class="stack biz-side">${panelSkeleton(7, 'sk-hours')}${panelSkeleton(3)}</div>
      </div>
    </div>
  </div>`);

/** kind: what a tap counts as (lib/visits.js). */
const act = (href, label, iconName, kind, external = true) => (href ? html`<li><a class="act" href="${href}" data-tap="${kind}"${external
  ? html` target="_blank" rel="noopener nofollow"` : ''}>${icon(iconName)}<span class="act__label">${label}</span>${external
  ? html`<span class="sr-only"> ${t('business.newTab')}</span>` : ''}</a></li>` : '');

/** "More to explore": same province (or region, e.g. Metro Manila) first, then same category. */
async function loadRelated(b, signal) {
  const section = document.getElementById('biz-related');
  if (!section) return;
  const near = b.province?.id ? { p_province_id: b.province.id } : b.region?.id ? { p_region_id: b.region.id } : null;
  const calls = [
    near ? rpc('search_businesses', { ...near, p_limit: 12 }, { signal }) : Promise.resolve([]),
    b.category?.id ? rpc('search_businesses', { p_category_id: b.category.id, p_limit: 12 }, { signal }) : Promise.resolve([]),
  ];
  const [nearRes, catRes] = await Promise.allSettled(calls);
  if (signal.aborted) return;
  const nearList = nearRes.status === 'fulfilled' ? nearRes.value : [];
  const catList = catRes.status === 'fulfilled' ? catRes.value : [];
  // Nearby listings of the same category first; the sort is stable, so the database order stays.
  const sameCat = (x) => (x.category_slug === b.category?.slug ? 0 : 1);
  const seen = new Set([b.id]);
  const list = [...[...nearList].sort((x, y) => sameCat(x) - sameCat(y)), ...catList]
    .filter((x) => x && x.slug && !seen.has(x.id) && seen.add(x.id))
    .slice(0, RELATED_MAX);
  if (!list.length) return; // the section stays hidden
  mount(section.querySelector('.related-list'), html`
    ${list.map((x) => html`<li>${rowCard(x)}</li>`)}
    <li>${directoryRowCard(t('home.moreAllTitle'), t('home.moreAllText'))}</li>`);
  section.hidden = false;
}

export async function businessPage({ params, signal }) {
  const main = document.getElementById('main');
  // Loading: the page in grey shapes on the dark header, so nothing flashes or jumps
  mount(main, pageSkeleton());
  let b;
  try {
    b = await rpc('get_business', { p_slug: params.slug }, { signal });
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    setChrome({ tabbar: true });
    setPage({ title: t('common.errorTitle'), noindex: true });
    mount(main, html`<div class="container page page--full">${errorState('biz-retry', { level: 1 })}</div>`);
    main.querySelector('#biz-retry').addEventListener('click', () => businessPage({ params, signal }));
    return;
  }
  if (signal.aborted) return;
  if (!b) {
    setChrome({ tabbar: true });
    setPage({ title: t('business.notFoundTitle'), noindex: true });
    mount(main, html`<div class="container page page--full">${emptyState(t('business.notFoundTitle'), t('business.notFoundText'),
      html`<p><a class="btn" href="/directory">${t('common.backToDirectory')}</a></p>`, { level: 1, iconName: 'search-x' })}</div>`);
    return;
  }

  drawBusiness(main, b, { signal });

  // Views and taps, for the owner: one number per day, nothing about the visitor
  countVisit(b.id, 'view');
  main.addEventListener('click', (e) => {
    const tap = e.target.closest('[data-tap]');
    if (tap) countVisit(b.id, tap.dataset.tap);
  }, { signal });
}

/** Draws the page of b (the shape of get_business()). preview: for the admin's Preview tab (admin/preview.js). */
export function drawBusiness(main, b, { signal, preview = false }) {
  const path = `/b/${b.slug}`;
  const area = areaName(b);
  const areaSlug = b.location.area_slug;
  const place = [b.location.name, area].filter(Boolean).join(', ');
  const look = categoryLook(b.category);
  const photos = (b.photos || []).map((p) => ({ ...p, url: photoUrl(p.path) })).filter((p) => p.url);
  setPage({
    title: `${preview ? 'Preview: ' : ''}${businessTitle(b)}`, fullTitle: true, description: businessDescription(b), path, noindex: preview,
    image: photos[0]?.url, type: 'business.business',
    jsonLd: preview ? null : businessJsonLd(b, absoluteUrl(path), photos.map((p) => p.url)),
  });

  const website = safeUrl(b.website_url);
  const facebook = safeUrl(b.facebook_url);
  const tel = telHref(b.phone);
  const messenger = messengerHref(b.messenger);
  const whatsapp = whatsappHref(b.whatsapp);
  const chat = messenger || whatsapp;
  const chatLabel = messenger ? t('business.messenger') : t('business.whatsapp');
  const chatIcon = messenger ? 'message-circle' : 'message-square';
  const email = mailHref(b.email);
  const map = mapHref(b);
  const showHours = hasHours(b.hours);
  const hasAddress = !!b.address || (b.latitude != null && b.longitude != null);

  // Call and chat: the first one present gets the mango colour
  const mainActions = [
    tel && { href: tel, label: t('business.call'), icon: 'phone', kind: 'call', external: false },
    chat && { href: chat, label: chatLabel, icon: chatIcon, kind: messenger ? 'messenger' : 'whatsapp', external: true },
  ].filter(Boolean);
  const mainButton = (a, i) => html`<a class="btn ${i === 0 ? 'btn--primary' : 'btn--glass'} btn--lg" href="${a.href}" data-tap="${a.kind}"${a.external
    ? html` target="_blank" rel="noopener nofollow"` : ''}>${icon(a.icon)}${a.label}${a.external
    ? html`<span class="sr-only"> ${t('business.newTab')}</span>` : ''}</a>`;

  // Phones: the Call/chat dock replaces the tab bar; with neither, the tab bar comes back
  setChrome(mainActions.length ? { dock: true } : { tabbar: true });

  mount(main, html`
    <section class="biz-hero" aria-labelledby="biz-title">
      <div class="mesh" aria-hidden="true"></div>
      <div class="gridlines" aria-hidden="true"></div>
      <div class="container">
        ${breadcrumb([
          { label: t('nav.home'), href: '/' },
          { label: area, href: `/${areaSlug}` },
          { label: b.location.name, href: `/${areaSlug}/${b.location.slug}` },
          { label: td(b.category.name), href: `/${areaSlug}/${b.location.slug}/${b.category.slug}` },
          { label: b.name },
        ])}
        <div class="biz-hero__grid">
          <div class="biz-id">
            <div class="biz-id__badges">
              <span class="badge badge--category">${icon(look.icon)}${td(b.category.name)}</span>
              ${b.is_featured ? html`<span class="badge badge--featured">${icon('sparkles')}${t('common.featured')}</span>` : ''}
              ${newBadge(b)}
              ${b.is_sample ? html`<span class="badge badge--glass">${icon('info')}${t('common.sample')}</span>` : ''}
            </div>
            <h1 class="biz-title" id="biz-title">${b.name}</h1>
            <div class="biz-meta">
              ${place ? html`<span class="biz-meta__loc">${icon('map-pin')}${place}</span>` : ''}
              ${showHours ? statusPill(b.hours, { glass: true, large: true, detail: true }) : ''}
            </div>
            <div class="actions" role="group" aria-label="${t('business.contactTitle')}">
              ${mainActions.length ? html`<div class="actions__main">${mainActions.map(mainButton)}</div>` : ''}
              <ul class="list-reset actions__more" aria-label="${t('business.moreContact')}">
                ${messenger ? act(whatsapp, t('business.whatsapp'), 'message-square', 'whatsapp') : ''}
                ${act(facebook, t('business.facebook'), 'facebook', 'facebook')}
                ${act(website, t('business.website'), 'globe', 'website')}
                ${act(email, t('business.email'), 'mail', 'email', false)}
                ${act(map, t('business.map'), 'navigation', 'map')}
                ${preview ? '' : saveAction(b)}
                <li><button class="act" type="button" id="share-btn" data-tap="share">${icon('share-2')}<span class="act__label">${t('business.share')}</span></button></li>
              </ul>
              <p class="sr-only" role="status" id="share-status"></p>
            </div>
          </div>
          ${photos.length ? gallery(photos) : noPhotoCover(look, td(b.category.name))}
        </div>
      </div>
    </section>

    <div class="biz-body">
      <div class="container">
        ${b.is_sample ? html`<p class="notice biz-notice">${t('business.sampleNote')}</p>` : ''}
        ${b.notice ? html`<p class="biz-news">${icon('megaphone')}<span><strong>${t('business.noticeLabel')}</strong>${b.notice}</span></p>` : ''}
        <div class="biz-layout">
          <div class="stack">
            ${b.short_description || b.description ? html`<section class="panel" aria-labelledby="about-title">
              ${panelHead('about-title', 'info', t('business.aboutTitle'))}
              ${b.short_description ? html`<p class="lead">${b.short_description}</p>` : ''}
              ${b.description ? html`<p class="body-text">${b.description}</p>` : ''}
            </section>` : ''}
            ${b.price_list?.length ? pricesPanel(b.price_list) : ''}
            ${b.tags?.length ? html`<section class="panel" aria-labelledby="tags-title">
              ${panelHead('tags-title', 'tag', t('business.servicesTitle'))}
              <ul class="list-reset tags">${b.tags.map((tag) => html`<li><a class="tag" href="/directory?q=${encodeURIComponent(tag)}">${icon('check')}${tag}</a></li>`)}</ul>
            </section>` : ''}
            ${hasAddress ? html`<section class="panel" id="address" aria-labelledby="addr-title">
              ${panelHead('addr-title', 'map-pin', t('business.addressTitle'))}
              <div class="addr">
                ${mapBox(b)}
                <div class="addr__info">
                  <address class="addr__lines">
                    ${b.address ? html`<strong>${b.address}</strong><span>${place}</span>` : html`<strong>${place}</strong>`}
                  </address>
                  <a class="btn" href="${map}" data-tap="map" target="_blank" rel="noopener nofollow">${icon('navigation')}${t('business.openInMaps')}${icon('arrow-up-right')}<span class="sr-only"> ${t('business.newTab')}</span></a>
                </div>
              </div>
            </section>` : ''}
          </div>
          <aside class="stack biz-side" aria-label="${showHours ? t('business.sideLabel') : t('business.sideLabelNoHours')}">
            ${showHours ? hoursPanel(b.hours) : ''}
            <div class="panel owner">
              <span class="squircle squircle--md tone-brand" aria-hidden="true">${icon('store')}</span>
              <p class="owner__text"><strong>${t('business.ownerTitle')}</strong>${t('business.ownerText')}</p>
              <a class="link-arrow" href="/contact">${t('business.ownerLink')}${icon('arrow-right')}</a>
            </div>
          </aside>
        </div>
      </div>
    </div>

    <section class="section section--flush" id="biz-related" aria-labelledby="related-title" hidden>
      <div class="container">
        <div class="section-head">
          <div class="section-head__main">
            <p class="eyebrow">${t('business.relatedEyebrow')}</p>
            <h2 class="section-title" id="related-title">${t('business.relatedTitle')}</h2>
          </div>
          <a class="link-arrow" href="/directory">${t('business.relatedLink')}${icon('arrow-right')}</a>
        </div>
        <ul class="list-reset row-grid related-list"></ul>
      </div>
    </section>

    ${mainActions.length ? html`<div class="float-bar dock" role="region" aria-label="${t('business.quickContact')}">
      ${mainActions.map(mainButton)}
    </div>` : ''}`);

  const shareBtn = main.querySelector('#share-btn');
  shareBtn.addEventListener('click', async () => {
    if (preview) { shareBtn.querySelector('.act__label').textContent = t('business.previewShare'); return; }   // it may have no address yet
    const url = absoluteUrl(path);
    try {
      if (navigator.share) { await navigator.share({ title: b.name, text: businessDescription(b), url }); return; }
      await navigator.clipboard.writeText(url);
      shareBtn.querySelector('.act__label').textContent = t('business.copied');
      main.querySelector('#share-status').textContent = t('business.copied');
    } catch { /* cancelled, or the browser blocked it */ }
  });

  // A tap on a photo enlarges it over the page. Ctrl/Shift/middle clicks still open it in a new tab.
  main.querySelector('.gallery')?.addEventListener('click', (e) => {
    const link = e.target.closest('.gallery-item');
    if (!link || !canOpenPhotos() || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const links = [...main.querySelectorAll('.gallery-item')];
    openPhotos(photos, { start: links.indexOf(link), label: t('a11y.photosOf', { name: b.name }), signal,
      onClose: (i) => links[i].focus({ preventScroll: true }) });
  });

  // Keyboard users: a focused photo that is only peeking in scrolls fully into view
  main.querySelector('.gallery')?.addEventListener('focusin', (e) => {
    e.target.closest('.gallery-item')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });

  startMap(main.querySelector('#biz-map'), b, { signal });

  loadRelated(b, signal).catch((err) => { if (!signal.aborted) console.error(err); });
}
