import { html, mount } from '../lib/html.js';
import { getCategories, getRegions, getProvinces, getCities, select } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { setQuery } from '../lib/router.js';
import { t } from '../i18n/index.js';
import { showResults } from '../components/results.js';
import { emptyState, errorState, loading } from '../components/layout.js';

const option = (value, label, selected) => html`<option value="${value}" ${selected ? 'selected' : ''}>${label}</option>`;

export async function directoryPage({ query, signal }) {
  const state = {
    q: query.get('q') || '',
    region: query.get('region') || '',
    province: query.get('province') || '',
    city: query.get('city') || '',
    category: query.get('category') || '',
    sort: query.get('sort') || 'relevance',
  };
  setPage({ title: t('directory.title'), description: t('meta.defaultDescription'), path: '/directory' });

  const main = document.getElementById('main');
  mount(main, html`
    <div class="container page">
      <h1>${t('directory.title')}</h1>
      <p class="muted">${t('directory.intro')}</p>
      <div class="directory-layout">
        <form id="filters" class="filters-box" role="search">${loading()}</form>
        <section id="results" aria-label="${t('directory.title')}"></section>
      </div>
    </div>`);
  const isNarrow = () => window.matchMedia('(max-width: 799px)').matches;

  let cats; let regions; let provinces;
  try {
    [cats, regions, provinces] = await Promise.all([getCategories(), getRegions(), getProvinces()]);
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    mount(main.querySelector('#filters'), errorState('dir-retry'));
    main.querySelector('#dir-retry').addEventListener('click', () => directoryPage({ query, signal }));
    return;
  }
  if (signal.aborted) return;

  // A city chosen on the homepage arrives as ?city=<id>: work out its province and region.
  if (state.city && !state.province) {
    try {
      const [loc] = await select('locations', `select=province_id,region_id&id=eq.${Number(state.city) || 0}`, { signal });
      if (loc) {
        state.province = provinces.find((p) => p.id === loc.province_id)?.slug || '';
        state.region = regions.find((r) => r.id === loc.region_id)?.slug || '';
      }
    } catch { /* the filter still works without the dropdowns */ }
    if (signal.aborted) return;
  }
  // If only a province is given, infer its region.
  const provinceRow = provinces.find((p) => p.slug === state.province);
  if (provinceRow && !state.region) state.region = regions.find((r) => r.id === provinceRow.region_id)?.slug || '';

  const form = main.querySelector('#filters');
  mount(form, html`
    <div class="search-row">
      <label for="f-q" class="sr-only">${t('directory.keyword')}</label>
      <input id="f-q" name="q" class="input" type="search" value="${state.q}" placeholder="${t('search.whatPlaceholder')}" enterkeyhint="search">
      <button class="btn btn-primary" type="submit">${t('common.search')}</button>
    </div>
    <details class="filters" ${isNarrow() ? '' : 'open'}>
    <summary>${t('directory.filters')} <span class="filter-count" aria-live="polite"></span></summary>
    <div class="filters-body">
    <div class="field">
      <label for="f-category" class="field-label">${t('directory.category')}</label>
      <select id="f-category" name="category" class="input">
        ${option('', t('directory.anyCategory'))}
        ${cats.map((c) => option(c.slug, c.name, c.slug === state.category))}
      </select>
    </div>
    <div class="field">
      <label for="f-region" class="field-label">${t('directory.region')}</label>
      <select id="f-region" name="region" class="input">
        ${option('', t('directory.anyRegion'))}
        ${regions.map((r) => option(r.slug, r.name, r.slug === state.region))}
      </select>
    </div>
    <div class="field">
      <label for="f-province" class="field-label">${t('directory.province')}</label>
      <select id="f-province" name="province" class="input"></select>
    </div>
    <div class="field">
      <label for="f-city" class="field-label">${t('directory.cityMunicipality')}</label>
      <select id="f-city" name="city" class="input"></select>
    </div>
    <div class="field">
      <label for="f-sort" class="field-label">${t('directory.sort')}</label>
      <select id="f-sort" name="sort" class="input">
        ${option('relevance', t('directory.sortRelevance'), state.sort === 'relevance')}
        ${option('name', t('directory.sortName'), state.sort === 'name')}
        ${option('newest', t('directory.sortNewest'), state.sort === 'newest')}
      </select>
    </div>
    <div class="filters-actions">
      <button class="btn btn-ghost btn-small" type="button" id="f-clear">${t('common.clear')}</button>
    </div>
    </div></details>`);

  const $ = (sel) => form.querySelector(sel);

  function fillProvinces() {
    const region = regions.find((r) => r.slug === state.region);
    const list = region ? provinces.filter((p) => p.region_id === region.id) : provinces;
    mount($('#f-province'), html`${option('', t('directory.anyProvince'))}${list.map((p) => option(p.slug, p.name, p.slug === state.province))}`);
    $('#f-province').disabled = list.length === 0;
  }

  async function fillCities() {
    const sel = $('#f-city');
    const province = provinces.find((p) => p.slug === state.province);
    const region = regions.find((r) => r.slug === state.region);
    let cities = [];
    if (province) cities = await getCities({ provinceId: province.id });
    else if (region) cities = await getCities({ regionId: region.id }); // places with no province (e.g. Metro Manila)
    if (signal.aborted) return;
    if (!cities.length) {
      mount(sel, option('', t('directory.chooseProvinceFirst')));
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    mount(sel, html`${option('', t('directory.anyCity'))}${cities.map((c) => option(String(c.id), c.name, String(c.id) === state.city))}`);
    if (state.city && !cities.some((c) => String(c.id) === state.city)) state.city = '';
  }

  async function run() {
    const active = [state.category, state.region, state.province, state.city].filter(Boolean).length;
    form.querySelector('.filter-count').textContent = active ? `(${active})` : '';
    setQuery({ q: state.q, category: state.category, region: state.region, province: state.province,
      city: state.city, sort: state.sort === 'relevance' ? '' : state.sort });
    const region = regions.find((r) => r.slug === state.region);
    const province = provinces.find((p) => p.slug === state.province);
    const category = cats.find((c) => c.slug === state.category);
    const args = {
      p_q: state.q || null,
      p_region_id: region?.id ?? null,
      p_province_id: province?.id ?? null,
      p_location_id: state.city ? Number(state.city) : null,
      p_category_id: category?.id ?? null,
      p_sort: state.sort,
    };
    await showResults(main.querySelector('#results'), args, {
      signal,
      empty: emptyState(t('directory.emptyTitle'), t('directory.emptyText'),
        html`<p><a href="/contact">${t('directory.emptyOwner')}</a></p>`),
    });
  }

  fillProvinces();
  await fillCities();
  if (signal.aborted) return;

  $('#f-region').addEventListener('change', async (e) => {
    state.region = e.target.value; state.province = ''; state.city = '';
    fillProvinces(); await fillCities(); run();
  });
  $('#f-province').addEventListener('change', async (e) => {
    state.province = e.target.value; state.city = '';
    const p = provinces.find((x) => x.slug === state.province);
    if (p) { state.region = regions.find((r) => r.id === p.region_id)?.slug || state.region; $('#f-region').value = state.region; }
    await fillCities(); run();
  });
  $('#f-city').addEventListener('change', (e) => { state.city = e.target.value; run(); });
  $('#f-category').addEventListener('change', (e) => { state.category = e.target.value; run(); });
  $('#f-sort').addEventListener('change', (e) => { state.sort = e.target.value; run(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    state.q = $('#f-q').value.trim();
    run();
  });
  $('#f-clear').addEventListener('click', async () => {
    Object.assign(state, { q: '', region: '', province: '', city: '', category: '', sort: 'relevance' });
    form.reset(); $('#f-q').value = ''; $('#f-category').value = ''; $('#f-region').value = ''; $('#f-sort').value = 'relevance';
    fillProvinces(); await fillCities(); run();
  });

  await run();
}
