// Place pages: /<province-or-region>, /<area>/<city-or-municipality>, /<area>/<city>/<category>
// (Metro Manila and the other regions use /metro-manila/...).
// A compact dark header (breadcrumb, place kind, h1, one-line description), then chips for the
// cities/categories of this place that have live listings (with their counts), the listings
// with "Load more", and a note for owners. Every count comes from the database.
// Unknown places show the not-found page.
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t, td } from '../i18n/index.js';
import { showResults, resultsPlaceholder } from '../components/results.js';
import { breadcrumb, emptyState, errorState, skeleton, skLine, skBox, times, speakLater } from '../components/layout.js';
import { categoryLook } from '../components/categories.js';
import { icon } from '../components/icons.js';
import { notFoundPage } from './notfound.js';

const enc = encodeURIComponent;
const countOf = (i) => Number(i.count ?? i.listing_count) || 0;
const sum = (items) => items.reduce((n, i) => n + countOf(i), 0);

/** Count bubble; screen readers hear "3 listings", not a bare number. */
const chipCount = (n) => html`<span class="place-chip__count">${n}<span class="sr-only"> ${n === 1
  ? t('common.listingWord') : t('common.listingsWord')}</span></span>`;

/** One chip. current: this chip is the page being shown (aria-current="page"). */
const chip = ({ href, label, count, current = false, look = null }) => html`<li>
  <a class="place-chip" href="${href}"${current ? html` aria-current="page"` : ''}>
    ${look ? html`<span class="squircle ${look.tone}" aria-hidden="true">${icon(look.icon)}</span>` : ''}
    <span class="place-chip__name">${label}</span>${chipCount(count)}</a></li>`;

/** A titled row of chips (a swipe row on phones, wrapping from 768px). */
const chipGroup = (id, iconName, title, chips) => html`
  <div class="place-group">
    <h2 class="place-group__title" id="${id}">${icon(iconName)}${title}</h2>
    <ul class="list-reset place-chips" aria-labelledby="${id}">${chips}</ul>
  </div>`;

// ---- Skeleton while the place loads: the dark header and the body in their final layout ----
const crumbSkeleton = () => html`<div class="crumbs"><ol><li>${skLine('sk-crumb', 100)}</li></ol></div>`;

/** Browse chips stand-in: groups = 2 on area pages (cities + categories), 1 on city pages. */
const browseShapes = (groups) => times(groups, () => html`<div class="place-group">
  ${skLine('place-group__title', 30)}
  <ul class="list-reset place-chips">${times(4, () => html`<li>${skBox('place-chip')}</li>`)}</ul>
</div>`);

/** Body stand-in: browse chips and listing placeholders (shown until both have loaded). */
const bodyShapes = (groups) => html`
  <div class="place-body">
    <div class="container">
      <div class="place-browse">${browseShapes(groups)}</div>
      <section class="place-results">
        ${skLine('place-results__title', 30)}${skLine('results-count', 40)}${resultsPlaceholder()}
      </section>
    </div>
  </div>`;

const pageSkeleton = (groups) => skeleton(html`
  <section class="place-hero">
    <div class="mesh"></div><div class="gridlines"></div>
    <div class="container">
      ${crumbSkeleton()}
      <div class="place-hero__body">
        ${skBox('eyebrow-chip')}
        <div class="place-hero__head">${skLine('place-hero__title', 60)}</div>
        <div class="place-hero__lead">${skLine('', 90)}${skLine('', 70)}${skLine('sk-phone', 40)}</div>
      </div>
    </div>
  </section>
  ${bodyShapes(groups)}`);

export async function placePage({ params, signal }) {
  const { area, city = null, category = null } = params;
  const main = document.getElementById('main');
  mount(main, pageSkeleton(city ? 1 : 2));

  let info;
  try {
    info = await rpc('resolve_place', { p_area: area, p_city: city, p_category: category }, { signal });
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    setPage({ title: t('common.errorTitle'), noindex: true });
    mount(main, html`<div class="container page page--full">${errorState('place-retry', { level: 1 })}</div>`);
    main.querySelector('#place-retry').addEventListener('click', () => placePage({ params, signal }));
    return;
  }
  if (signal.aborted) return;
  if (!info?.area_kind || (city && !info.location) || (category && !info.category)) {
    notFoundPage();
    return;
  }

  const isProvince = info.area_kind === 'province';
  const areaName = isProvince ? info.province.name : info.region.name;
  const areaSlug = area.toLowerCase();
  const loc = info.location;
  const cat = info.category;
  const areaHref = `/${enc(areaSlug)}`;
  const cityHref = loc ? `${areaHref}/${enc(loc.slug)}` : null;
  const placeName = loc ? loc.name : areaName;

  let title; let description; let lead;
  if (cat && loc) {
    title = t('place.titleCategoryCity', { category: td(cat.name), city: loc.name, area: areaName });
    description = t('place.descCategoryCity', { category: td(cat.name), city: loc.name, area: areaName });
    lead = t('place.leadCategory');
  } else if (loc) {
    title = t('place.titleCity', { city: loc.name, area: areaName });
    description = t('place.descCity', { city: loc.name, area: areaName });
    lead = t('place.leadCity', { city: loc.name });
  } else {
    title = t('place.titleArea', { area: areaName });
    description = t('place.descAreaPlain', { area: areaName });   // the top categories are added once they load
    lead = t('place.leadArea', { area: areaName });
  }
  setPage({ title, description });

  let kind;
  if (loc) kind = t(loc.type === 'municipality' ? 'place.kindMunicipality' : 'place.kindCity', { area: areaName });
  else kind = isProvince && info.region?.name ? t('place.kindProvince', { region: info.region.name }) : t('place.kindRegion');
  const look = cat ? categoryLook(cat) : null;

  const crumbs = [{ label: t('nav.home'), href: '/' }, { label: areaName, href: areaHref }];
  if (loc) crumbs.push({ label: loc.name, href: cityHref });
  if (cat) crumbs.push({ label: td(cat.name) });

  // Empty: say so, invite owners, and offer the next place up (city -> area -> directory)
  const parent = cat ? { href: cityHref, label: t('place.emptyBack', { place: loc.name }) }
    : loc ? { href: areaHref, label: t('place.emptyBack', { place: areaName }) }
      : { href: '/directory', label: t('place.emptyDirectory') };
  const empty = emptyState(t('place.emptyTitle'),
    cat ? t('place.emptyTextCategory', { category: td(cat.name), place: placeName }) : t('place.emptyText'),
    html`<p>${t('place.emptyOwner')}</p>
      <p class="place-empty__actions">
        <a class="btn btn--dark" href="/contact">${t('nav.listYourBusiness')}${icon('arrow-right')}</a>
        <a class="btn" href="${parent.href}">${parent.label}</a>
      </p>`,
    { iconName: 'store' });

  // The header goes in now; the body keeps its skeleton until the browse chips AND the first
  // listings have loaded, then replaces it in one step, so nothing moves when either arrives
  // (however many rows the chips wrap to). The real body is built off the page meanwhile.
  mount(main, html`
    <section class="place-hero" aria-labelledby="place-title">
      <div class="mesh" aria-hidden="true"></div>
      <div class="gridlines" aria-hidden="true"></div>
      <div class="place-hero__art ${look ? look.tone : 'tone-brand'}" aria-hidden="true">
        <span class="cover__rings"></span><span class="cover__glass">${icon(look ? look.icon : 'map-pin')}</span>
      </div>
      <div class="container">
        ${breadcrumb(crumbs)}
        <div class="place-hero__body">
          <p class="eyebrow-chip"><span class="eyebrow-chip__icon" aria-hidden="true">${icon('map-pin')}</span>${kind}</p>
          <div class="place-hero__head">
            ${look ? html`<span class="squircle ${look.tone}" aria-hidden="true">${icon(look.icon)}</span>` : ''}
            <h1 class="place-hero__title" id="place-title">${title}</h1>
          </div>
          <p class="place-hero__lead">${lead}</p>
        </div>
      </div>
    </section>
    ${skeleton(bodyShapes(loc ? 1 : 2))}`);
  const waiting = main.lastElementChild;

  const body = document.createElement('div');
  mount(body, html`
    <div class="place-body">
      <div class="container">
        <nav class="place-browse" id="place-browse" aria-label="${t('place.browseLabel', { place: placeName })}" hidden></nav>
        <section class="place-results" aria-labelledby="results-title">
          <h2 class="place-results__title" id="results-title">${t('place.resultsTitle')}</h2>
          <div id="results"></div>
        </section>
        <aside class="panel owner place-owner" id="place-owner" aria-labelledby="place-owner-title" hidden>
          <span class="squircle squircle--md tone-brand" aria-hidden="true">${icon('store')}</span>
          <p class="owner__text"><strong id="place-owner-title">${t('place.ownerTitle', { place: placeName })}</strong>${t('place.ownerText')}</p>
          <a class="link-arrow" href="/contact">${t('nav.listYourBusiness')}${icon('arrow-right')}</a>
        </aside>
      </div>
    </div>`);

  const args = {
    p_region_id: isProvince ? null : info.region.id,
    p_province_id: isProvince ? info.province.id : null,
    p_location_id: loc?.id ?? null,
    p_category_id: cat?.id ?? null,
    p_sort: 'relevance',
  };

  // Browse chips: only the places/categories that currently have live listings (none: no chips).
  const browse = body.querySelector('#place-browse');
  const browseTask = (async () => {
    if (loc) {
      const cats = await rpc('browse_city_categories', { p_location_id: loc.id }, { signal });
      if (signal.aborted || !cats.length) return;
      mount(browse, chipGroup('place-cats', 'layout-grid', t('place.categoriesTitle'), [
        chip({ href: cityHref, label: t('place.allCategories'), count: sum(cats), current: !cat,
          look: { icon: 'layout-grid', tone: 'tone-brand' } }),
        ...cats.map((c) => chip({ href: `${cityHref}/${enc(c.slug)}`, label: td(c.name), count: countOf(c),
          current: c.slug === cat?.slug, look: categoryLook(c) })),
      ]));
    } else {
      const data = await rpc('browse_area', { p_area: areaSlug }, { signal });
      if (signal.aborted) return;
      const cities = data?.cities || [];
      const cats = data?.categories || [];
      const top = cats.slice(0, 4).map((c) => td(c.name)).join(', ');
      if (top) description = t('place.descArea', { area: areaName, categories: top });
      if (!cities.length && !cats.length) return;
      const filterKey = isProvince ? 'province' : 'region';
      mount(browse, html`
        ${cities.length ? chipGroup('place-cities', 'map-pin', t('place.citiesTitle'), [
          chip({ href: areaHref, label: t('place.allIn', { place: areaName }), count: sum(cities), current: true }),
          ...cities.map((c) => chip({ href: `/${enc(c.area_slug)}/${enc(c.slug)}`, label: c.name, count: countOf(c) })),
        ]) : ''}
        ${cats.length ? chipGroup('place-cats', 'layout-grid', t('place.categoriesTitle'),
          cats.map((c) => chip({ href: `/directory?${filterKey}=${enc(areaSlug)}&category=${enc(c.slug)}`,
            label: td(c.name), count: countOf(c), look: categoryLook(c) }))) : ''}`);
    }
    browse.hidden = false;
  })().catch((err) => { if (!signal.aborted) console.error(err); });

  const [results] = await Promise.all([showResults(body.querySelector('#results'), args, { signal, empty }), browseTask]);
  if (signal.aborted) return;
  const hasListings = results.total > 0;
  // The empty state brings its own heading and the owner invitation (an error keeps "Listings")
  body.querySelector('#results-title').hidden = !!body.querySelector('#results .empty-state:not([role="alert"])');
  body.querySelector('#place-owner').hidden = !hasListings;
  waiting.replaceWith(...body.childNodes);
  // The count line (aria-live) got its text off the page: have it read out now that it is on it
  speakLater(main.querySelector('#results .results-count'));
  // Empty places are valid URLs, but we ask search engines not to index them.
  setPage({ title, description, noindex: !hasListings });
}
