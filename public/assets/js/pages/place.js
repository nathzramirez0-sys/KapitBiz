// /[province]/[city-or-municipality]/[category]   (Metro Manila uses /metro-manila/...)
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { showResults } from '../components/results.js';
import { breadcrumb, emptyState, errorState, loading } from '../components/layout.js';
import { notFoundPage } from './notfound.js';

export async function placePage({ params, signal }) {
  const { area, city = null, category = null } = params;
  const main = document.getElementById('main');
  mount(main, html`<div class="container page">${loading()}</div>`);

  let info;
  try {
    info = await rpc('resolve_place', { p_area: area, p_city: city, p_category: category }, { signal });
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    mount(main, html`<div class="container page">${errorState('place-retry')}</div>`);
    main.querySelector('#place-retry').addEventListener('click', () => placePage({ params, signal }));
    return;
  }
  if (signal.aborted) return;
  if (!info?.area_kind || (city && !info.location) || (category && !info.category)) {
    notFoundPage();
    return;
  }

  const areaName = info.area_kind === 'province' ? info.province.name : info.region.name;
  const areaSlug = area.toLowerCase();
  const loc = info.location;
  const cat = info.category;

  let title; let description;
  if (cat && loc) {
    title = t('place.titleCategoryCity', { category: cat.name, city: loc.name, area: areaName });
    description = t('place.descCategoryCity', { category: cat.name, city: loc.name, area: areaName });
  } else if (loc) {
    title = t('place.titleCity', { city: loc.name, area: areaName });
    description = t('place.descCity', { city: loc.name, area: areaName });
  } else {
    title = t('place.titleArea', { area: areaName });
    description = t('place.descAreaPlain', { area: areaName });
  }

  const crumbs = [{ label: t('nav.home'), href: '/' }, { label: areaName, href: `/${areaSlug}` }];
  if (loc) crumbs.push({ label: loc.name, href: `/${areaSlug}/${loc.slug}` });
  if (cat) crumbs.push({ label: cat.name, href: '#' });

  mount(main, html`
    <div class="container page">
      ${breadcrumb(crumbs)}
      <h1>${title}</h1>
      <div id="place-browse"></div>
      <section id="results" aria-label="${title}"></section>
    </div>`);

  const args = {
    p_region_id: info.area_kind === 'region' ? info.region.id : null,
    p_province_id: info.area_kind === 'province' ? info.province.id : null,
    p_location_id: loc?.id ?? null,
    p_category_id: cat?.id ?? null,
    p_sort: 'relevance',
  };

  // Browse chips: only places/categories that currently have live listings.
  const browse = main.querySelector('#place-browse');
  const chips = (items, hrefFor, activeSlug) => html`<ul class="chip-list">${items.map((i) => html`<li>
      <a class="chip${i.slug === activeSlug ? ' chip-active' : ''}" href="${hrefFor(i)}" ${i.slug === activeSlug ? html`aria-current="page"` : ''}>
        ${i.icon ? html`<span aria-hidden="true">${i.icon}</span> ` : ''}${i.name} <span class="chip-count">${i.count ?? i.listing_count}</span></a></li>`)}</ul>`;

  const browseTask = (async () => {
    if (loc) {
      const cats = await rpc('browse_city_categories', { p_location_id: loc.id }, { signal });
      if (signal.aborted || !cats.length) return;
      mount(browse, html`<h2 class="section-subtitle">${t('place.categoriesTitle')}</h2>
        ${chips(cats, (c) => `/${areaSlug}/${loc.slug}/${c.slug}`, cat?.slug)}`);
    } else {
      const data = await rpc('browse_area', { p_area: areaSlug }, { signal });
      if (signal.aborted) return;
      const catNames = data.categories.slice(0, 4).map((c) => c.name).join(', ');
      if (catNames) setPage({ title, description: t('place.descArea', { area: areaName, categories: catNames }) });
      const filterKey = info.area_kind === 'province' ? 'province' : 'region';
      mount(browse, html`
        ${data.cities.length ? html`<h2 class="section-subtitle">${t('place.citiesTitle')}</h2>
          ${chips(data.cities, (c) => `/${c.area_slug}/${c.slug}`)}` : ''}
        ${data.categories.length ? html`<h2 class="section-subtitle">${t('place.categoriesTitle')}</h2>
          ${chips(data.categories, (c) => `/directory?${filterKey}=${encodeURIComponent(areaSlug)}&category=${encodeURIComponent(c.slug)}`)}` : ''}`);
    }
  })().catch((err) => { if (!signal.aborted) console.error(err); });

  const results = await showResults(main.querySelector('#results'), args, {
    signal,
    empty: emptyState(t('place.emptyTitle'), t('place.emptyText'),
      html`<p><a href="/contact">${t('directory.emptyOwner')}</a></p>`),
  });
  if (signal.aborted) return;
  // Empty places are valid URLs, but we ask search engines not to index them.
  setPage({ title, description, noindex: results.total === 0 });
  await browseTask;
}
