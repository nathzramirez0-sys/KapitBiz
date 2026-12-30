// Business directory (/directory and /search).
// Light page header with the search (what + where), the sticky category strip as the category
// filter, then the results: count (aria-live), sort, removable filter chips, cards and "Load more".
// Every filter lives in the URL (?q=, ?category=, ?city=, ?province=, ?region=, ?open=1, ?sort=, ?near=1,
// ?view=map), so any view can be shared, and links from other pages (home, place pages, business tags) keep
// working. The visitor's position is never in it (lib/near.js).
import { html, mount } from '../lib/html.js';
import { rpc, select, getCategories, getRegions, getProvinces } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { setQuery, navigate } from '../lib/router.js';
import { canLocate, findMe, findMeQuietly } from '../lib/near.js';
import { byDistance, roundSpot } from '../lib/distance.js';
import { splitNear, onlyNear, searchWords } from '../lib/where-words.js';
import { t, td } from '../i18n/index.js';
import { showResults, resultsPlaceholder } from '../components/results.js';
import { placeSearch } from '../components/place-search.js';
import { whatSearch } from '../components/what-search.js';
import { categoryLook } from '../components/categories.js';
import { scrollArrows } from '../components/scroll-arrows.js';
import { icon } from '../components/icons.js';
import { emptyState, errorState } from '../components/layout.js';

const SORTS = [['relevance', 'directory.sortRelevance'], ['name', 'directory.sortName'], ['newest', 'directory.sortNewest'],
  ...(canLocate() ? [['distance', 'directory.sortNear']] : [])];   // = the "Near me" button

export async function directoryPage({ query, signal }) {
  // The category strip is the category filter here (app.js turns on html.has-catbar for this route)
  setPage({ title: t('directory.title'), description: t('meta.defaultDescription'), path: '/directory' });

  const sortParam = query.get('sort');
  const typed = splitNear(query.get('q'));   // "lechon near me" = lechon, with Near me on
  const state = {
    q: typed.q,
    category: query.get('category') || '',
    sort: (typed.near || query.get('near') === '1') && canLocate() ? 'distance'
      : SORTS.some(([v]) => v === sortParam && v !== 'distance') ? sortParam : 'relevance',
    open: query.get('open') === '1', // only businesses open right now (Philippine time)
    view: query.get('view') === 'map' ? 'map' : 'list',
    place: null, // { kind: 'city' | 'province' | 'region', id, name, area_slug }
  };

  const main = document.getElementById('main');
  mount(main, html`
    <div class="dir">
      <div class="dir-head">
        <div class="container">
          <h1 class="dir-head__title">${t('directory.title')}</h1>
          <p class="dir-head__intro">${t('directory.intro')}</p>
          <form class="dir-search" id="dir-search" role="search" aria-label="${t('directory.searchLabel')}">
            <div class="dir-search__field">
              ${icon('search')}
              <div class="dir-search__text" id="dir-what"></div>
            </div>
            <div class="dir-search__field">
              ${icon('map-pin')}
              <div class="dir-search__text" id="dir-place"></div>
            </div>
            <button class="btn btn--primary btn--lg dir-search__btn" type="submit">${icon('search')}<span class="dir-search__btn-text">${t('common.search')}</span></button>
          </form>
          <p class="dir-search__msg" id="dir-place-msg" aria-live="polite"></p>
        </div>
      </div>

      <nav class="catbar dir-catbar" aria-label="${t('a11y.categoriesNav')}">
        <ul class="list-reset catbar__list" id="dir-cats"></ul>
      </nav>

      <section class="container dir-results" aria-labelledby="dir-results-title">
        <div class="dir-bar">
          <div class="dir-bar__main">
            <h2 class="sr-only" id="dir-results-title">${t('directory.resultsTitle')}</h2>
            <p class="dir-count" id="dir-count" aria-live="polite" tabindex="-1">${t('a11y.loading')}</p>
            <ul class="list-reset dir-active" id="dir-active" aria-label="${t('directory.activeFilters')}" hidden></ul>
          </div>
          <div class="dir-tools">
            <div class="dir-view" role="group" aria-label="${t('directory.viewLabel')}">
              ${[['list', 'layout-grid'], ['map', 'map']].map(([v, ic]) => html`<button type="button" data-view="${v}" aria-pressed="${v === state.view}">${icon(ic)}<span>${t(`directory.${v}`)}</span></button>`)}
            </div>
            <button class="dir-open" id="dir-open" type="button" aria-pressed="${state.open}">${t('directory.openNow')}</button>
            ${canLocate() ? html`<button class="dir-open dir-near" id="dir-near" type="button" aria-pressed="${state.sort === 'distance'}">${icon('locate')}${t('directory.nearMe')}</button>` : ''}
            <div class="dir-sort${state.sort === 'relevance' ? '' : ' is-set'}">
              ${icon('arrow-up-down')}
              <label class="dir-sort__label" for="dir-sort">${t('directory.sort')}</label>
              <select class="input dir-sort__select" id="dir-sort">
                ${SORTS.map(([v, key]) => html`<option value="${v}" ${v === state.sort ? 'selected' : ''}>${t(key)}</option>`)}
              </select>
            </div>
          </div>
        </div>
        <p class="dir-note" id="dir-note" role="status"></p>
        <div class="dir-results__list" id="results"${state.view === 'map' ? html` hidden` : ''}>${resultsPlaceholder()}</div>
        <div class="dir-map" id="dir-map"${state.view === 'list' ? html` hidden` : ''}></div>
      </section>
    </div>`);

  const $ = (sel) => main.querySelector(sel);
  const form = $('#dir-search');
  const placeMsg = $('#dir-place-msg');
  const catList = $('#dir-cats');
  scrollArrows(catList, { signal });
  const countEl = $('#dir-count');
  const chipList = $('#dir-active');
  const sortSel = $('#dir-sort');
  const openBtn = $('#dir-open');
  const nearBtn = $('#dir-near');
  const note = $('#dir-note');
  const resultsEl = $('#results');
  const mapEl = $('#dir-map');
  const section = $('.dir-results');
  const catbar = $('.dir-catbar');

  const what = whatSearch($('#dir-what'), {
    id: 'dir-q', value: state.q, labelClass: 'dir-search__label', inputClass: 'dir-search__input',
    onChoose: (s) => {
      if (s.kind === 'business') { navigate(`/b/${encodeURIComponent(s.slug)}`); return; }
      if (s.kind === 'category') state.category = s.slug;
      state.q = qInput.value.trim();
      if (s.near) nearByWords();
      run();
    },
  });
  const qInput = what.input;
  /** Take over what is typed. A "near me" in it leaves the field and turns Near me on. */
  const takeWords = () => {
    const { q, near } = splitNear(qInput.value);
    state.q = q;
    if (near) { qInput.value = q; nearByWords(); }
  };

  const place = placeSearch($('#dir-place'), {
    labelClass: 'dir-search__label',
    inputClass: 'dir-search__input',
    kindIcons: true,
    nearMe: true,
    onSelect: (p) => {
      clearPlaceMsg();
      if (!p) return; // an emptied field applies on Search
      state.place = p;
      takeWords();
      if (ready) run();
    },
  });

  // ---- URLs for the current filters (category links, the address bar) ----
  const params = (over = {}) => {
    const s = { ...state, ...over };
    const p = new URLSearchParams();
    if (s.q) p.set('q', s.q);
    if (s.category) p.set('category', s.category);
    if (s.place) p.set(s.place.kind, s.place.kind === 'city' ? String(s.place.id) : s.place.area_slug);
    if (s.open) p.set('open', '1');
    if (s.sort === 'distance') p.set('near', '1');
    else if (s.sort !== 'relevance') p.set('sort', s.sort);
    if (s.view === 'map') p.set('view', 'map');
    return p;
  };
  const urlFor = (over) => { const p = params(over).toString(); return `${location.pathname}${p ? `?${p}` : ''}`; };

  // ---- Category strip: drawn once ("All" right away, the categories when loaded), then only
  // its links and aria-current change, so keyboard focus is never lost ----
  function renderCats(list = []) {
    mount(catList, html`
      <li><a class="catbar__item" href="/directory" data-cat="" aria-label="${t('directory.anyCategory')}">${icon('layout-grid')}${t('categories.all')}</a></li>
      ${list.map((c) => {
        const look = categoryLook(c);
        return html`<li><a class="catbar__item" href="/directory" data-cat="${c.slug}"
          ${look.short !== td(c.name) ? html`aria-label="${td(c.name)}"` : ''}>${icon(look.icon)}${look.short}</a></li>`;
      })}`);
    updateCats();
  }
  function updateCats() {
    catList.querySelectorAll('a[data-cat]').forEach((a) => {
      a.href = urlFor({ category: a.dataset.cat });
      if (a.dataset.cat === state.category) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }
  function revealActiveCat() {
    const a = catList.querySelector('[aria-current]');
    if (!a || catList.scrollWidth <= catList.clientWidth) return;
    catList.scrollLeft = a.parentElement.offsetLeft - (catList.clientWidth - a.offsetWidth) / 2;
  }
  renderCats();

  // ---- Open now and the sort work right away: a choice made while the lists below still load is
  // used by the first search ----
  let ready = false;
  let spot = null;     // where the visitor is, once they asked for "Near me"
  let looking = 0;     // the number of the question that is still open
  let asked = 0;
  let problem = '';    // why Near me did not work, for the next search to say
  let byPage = state.sort === 'distance';   // Near me was turned on by typed words or a link, not by a tap
  let said = '';
  const say = (key) => { said = key; note.textContent = key && t(key); };   // the line under the buttons
  const stopLooking = () => { looking = 0; nearBtn?.removeAttribute('aria-busy'); };
  /** Near me: ask the browser where we are, then sort by distance. Without an answer nothing changes.
   *  quiet: no question, only a position the visitor allowed before. */
  async function nearMe({ quiet = false } = {}) {
    const mine = looking = asked += 1;
    nearBtn.setAttribute('aria-busy', 'true');
    say('directory.nearFinding');
    let here; let failed;
    try { here = await (quiet ? findMeQuietly() : findMe()); if (!here) failed = 'directory.nearTap'; }
    catch (err) { failed = err.code === 1 ? 'directory.nearDenied' : 'directory.nearFailed'; }
    if (signal.aborted || looking !== mine) return;   // something else was chosen in the meantime
    stopLooking();
    if (failed) {
      sortSel.value = state.sort;
      say(failed);
      if (!ready) problem = failed;
      return;
    }
    spot = here;
    byPage = quiet;
    state.sort = 'distance';
    if (ready) run(); else showSort();
  }
  // (a lookup that is still open, for example after a tap, goes on and counts for the new search too)
  const nearByWords = () => { if (canLocate() && state.sort !== 'distance' && !looking) nearMe({ quiet: true }); };
  const showSort = () => {
    const near = state.sort === 'distance';
    sortSel.value = state.sort;
    $('.dir-sort').classList.toggle('is-set', !['relevance', 'distance'].includes(state.sort));
    nearBtn?.setAttribute('aria-pressed', String(near));
    if (!looking) say(near ? 'directory.nearNote' : problem);
  };
  const setSort = (sort) => {
    if (sort === 'distance') { nearMe(); return; }
    stopLooking();
    problem = '';
    state.sort = sort;
    if (ready) run(); else showSort();
  };
  sortSel.addEventListener('change', () => setSort(sortSel.value));
  nearBtn?.addEventListener('click', () => setSort(looking ? state.sort : state.sort === 'distance' ? 'relevance' : 'distance'));
  openBtn.addEventListener('click', () => {
    state.open = !state.open;
    openBtn.setAttribute('aria-pressed', String(state.open));
    if (ready) run();
  });

  // ---- Lists the filters need (cached for the session after the first visit) ----
  let cats; let regions; let provinces;
  const quietly = state.sort === 'distance' ? findMeQuietly() : null;   // opened with ?near=1
  try {
    [cats, regions, provinces] = await Promise.all([getCategories(), getRegions(), getProvinces()]);
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    countEl.textContent = '';
    mount(resultsEl, errorState('dir-retry'));
    $('#dir-retry').addEventListener('click', () => directoryPage({ query, signal }));
    return;
  }
  if (signal.aborted) return;

  // ---- The place from the URL: ?city=<id> (from the homepage search), ?province= or ?region= <slug> ----
  const cityId = Number(query.get('city')) || 0;
  if (cityId) {
    try {
      const [loc] = await select('locations', `select=id,name,slug,area_slug&id=eq.${cityId}`, { signal });
      // (a place chosen while this was loading wins)
      if (loc && !state.place) state.place = { kind: 'city', id: loc.id, name: loc.name, area_slug: loc.area_slug, slug: loc.slug };
    } catch (err) {
      if (signal.aborted) return;
      console.error(err);
    }
    if (signal.aborted) return;
  }
  if (!state.place) {
    const prov = provinces.find((p) => p.slug === query.get('province'));
    const reg = regions.find((r) => r.slug === query.get('region'));
    if (prov) state.place = { kind: 'province', id: prov.id, name: prov.name, area_slug: prov.slug };
    else if (reg) state.place = { kind: 'region', id: reg.id, name: reg.name, area_slug: reg.slug };
  }
  if (state.place) place.set(state.place);
  if (state.category && !cats.some((c) => c.slug === state.category)) state.category = '';

  // ---- Removable chips for the active filters ----
  const activeCount = () => [state.q, state.place, state.category, state.open].filter(Boolean).length;
  function renderChips() {
    const cat = cats.find((c) => c.slug === state.category);
    const chips = [];
    if (state.q) chips.push({ key: 'q', ic: 'search', label: t('directory.queryChip', { q: state.q }) });
    if (state.place) chips.push({ key: 'place', ic: 'map-pin', label: state.place.name });
    if (cat) chips.push({ key: 'category', ic: categoryLook(cat).icon, label: td(cat.name) });
    chipList.hidden = !chips.length;
    mount(chipList, html`${chips.map((c) => html`<li>
        <button class="dir-chip" type="button" data-remove="${c.key}" aria-label="${t('directory.removeFilter', { label: c.label })}">
          ${icon(c.ic)}<span class="dir-chip__label">${c.label}</span><span class="dir-chip__x">${icon('x')}</span>
        </button></li>`)}
      ${chips.length && activeCount() > 1 ? html`<li><button class="dir-clear" type="button" data-remove="all">${t('common.clear')}</button></li>` : ''}`);
  }

  // ---- No results: say what was searched and offer ways out ----
  function emptyView() {
    const popular = t('home.popular');
    const filtered = activeCount() > 0;
    const widen = state.q && (state.place || state.category);
    const near = state.sort === 'distance';
    const [title, text] = near ? ['directory.emptyTitle', 'directory.emptyNear'] : state.open ? ['directory.emptyOpenTitle', 'directory.emptyOpenText']
      : ['directory.emptyTitle', filtered ? 'directory.emptyText' : 'directory.emptyAll'];
    return emptyState(t(title), t(text), html`
      ${filtered || near ? html`<div class="dir-empty__actions">
        ${near ? html`<button class="btn btn--dark" type="button" data-remove="near">${icon('layout-grid')}${t('directory.nearOff')}</button>` : ''}
        ${state.open ? html`<button class="btn btn--dark" type="button" data-remove="open">${icon('clock')}${t('directory.showClosed')}</button>` : ''}
        ${widen ? html`<button class="btn${state.open ? '' : ' btn--dark'}" type="button" data-remove="widen">${icon('search')}${t('directory.searchEverywhere', { q: state.q })}</button>` : ''}
        ${filtered ? html`<button class="btn" type="button" data-remove="all">${icon('x')}${t('common.clear')}</button>` : ''}
      </div>` : ''}
      ${Array.isArray(popular) && popular.length ? html`<div class="dir-empty__popular">
        <p class="dir-empty__label" id="dir-popular-label">${t('directory.tryPopular')}</p>
        <ul class="list-reset dir-empty__chips" aria-labelledby="dir-popular-label">
          ${popular.map((p) => html`<li><a class="dir-pop" href="/directory?q=${encodeURIComponent(p)}">${icon('search')}${p}</a></li>`)}
        </ul>
      </div>` : ''}
      <p class="dir-empty__owner"><a href="/contact">${t('directory.emptyOwner')}</a></p>`, { iconName: 'search-x' });
  }

  // ---- Run the search (each new run cancels the one still loading) ----
  let runCtl = null;
  let map = null;   // components/results-map.js, once somebody opened the map
  async function run({ scroll = false } = {}) {
    updateCats();
    main.querySelectorAll('.dir-view [data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
    if (!ready) return;   // the first search uses what is chosen now
    runCtl?.abort();
    const ctl = new AbortController();
    runCtl = ctl;
    const stop = () => ctl.abort();
    signal.addEventListener('abort', stop, { once: true });

    const q = params();
    setQuery({ q: state.q, category: state.category, sort: q.get('sort'), near: q.get('near'), view: q.get('view'),
      city: q.get('city'), province: q.get('province'), region: q.get('region'), open: q.get('open') });
    openBtn.setAttribute('aria-pressed', String(state.open));
    showSort();
    problem = '';
    const onMap = state.view === 'map';
    resultsEl.hidden = onMap;
    mapEl.hidden = !onMap;
    $('.dir-sort').hidden = onMap;   // pins have no order
    renderChips();
    // A category picked in the stuck strip: bring the results count back into view under it
    if (scroll && section.getBoundingClientRect().top < catbar.getBoundingClientRect().bottom) section.scrollIntoView({ block: 'start' });

    const category = cats.find((c) => c.slug === state.category);
    const p = state.place;
    const near = state.sort === 'distance';
    const about = near && roundSpot(spot);   // only this leaves the browser
    const args = {
      p_q: searchWords(state.q) || null,
      p_region_id: p?.kind === 'region' ? p.id : null,
      p_province_id: p?.kind === 'province' ? p.id : null,
      p_location_id: p?.kind === 'city' ? p.id : null,
      p_category_id: category?.id ?? null,
      p_sort: state.sort,
      ...(state.open && { p_open_now: true }),
      ...(near && { p_lat: about.lat, p_lng: about.lng }),
    };
    if (onMap) await showOnMap(args, ctl.signal);
    else {
      const found = await showResults(resultsEl, args, { signal: ctl.signal, count: countEl, keep: true, empty: emptyView(),
        emptyTitle: t(state.open && !near ? 'directory.emptyOpenTitle' : 'directory.emptyTitle'),
        ...(near && { pageSize: 60, arrange: (rows) => byDistance(rows, spot) }) });
      if (near && byPage && found.none && !ctl.signal.aborted) {   // nobody tapped Near me: better in any order than nothing
        state.sort = 'relevance';
        problem = 'directory.nearNone';
        run();
      } else if (found.none && !ctl.signal.aborted && ['directory.nearTap', 'directory.nearNone'].includes(said)) say('');   // nothing to sort
    }
    signal.removeEventListener('abort', stop);
  }
  async function showOnMap(args, stopped) {
    if (!map) {
      countEl.textContent = t('a11y.loading');
      try { map ??= (await import('../components/results-map.js')).resultsMap(mapEl, { signal }); }
      catch (err) {
        if (stopped.aborted) return;
        console.error(err);
        countEl.textContent = '';
        mount(mapEl, errorState('map-load'));
        $('#map-load').addEventListener('click', () => location.reload());   // a failed import is not tried again
        return;
      }
      if (stopped.aborted) return;
    }
    await map.show(args, { signal: stopped, count: countEl, spot: state.sort === 'distance' ? spot : null, empty: emptyView() });
  }

  // ---- Search form: a typed place that was not picked from the list uses the best match ----
  function clearPlaceMsg() {
    placeMsg.textContent = '';
    place.input.removeAttribute('aria-invalid');
    place.input.removeAttribute('aria-describedby');
  }
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearPlaceMsg();
    what.close();
    place.close();
    const typed = place.input.value.trim();
    let chosen = place.value;
    if (!chosen && onlyNear(typed)) {   // "near me" as the place
      place.clear();
      nearByWords();
    } else if (!chosen && typed) {
      try {
        [chosen] = typed.length >= 2 ? await rpc('search_places', { p_q: typed, p_limit: 1 }, { signal }) : [];
      } catch (err) {
        if (signal.aborted) return;
        console.error(err);
      }
      if (signal.aborted) return;
      if (!chosen) {
        mount(placeMsg, html`${icon('circle-alert')}<span>${t('directory.placeNotFound', { place: typed })}</span>`);
        place.input.setAttribute('aria-invalid', 'true');
        place.input.setAttribute('aria-describedby', 'dir-place-msg');
        place.input.focus();
        return;
      }
      place.set(chosen);
    }
    takeWords();
    state.place = chosen || null;
    run();
  });
  place.input.addEventListener('input', () => { if (placeMsg.textContent) clearPlaceMsg(); });

  // ---- Category strip: filter in place (modified clicks still open a new tab) ----
  catList.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-cat]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.dataset.cat === state.category) return;
    state.category = a.dataset.cat;
    run({ scroll: true });
  });

  // ---- Removing filters: chips, "Clear filters", and the buttons in the empty state ----
  main.querySelector('.dir-results').addEventListener('click', (e) => {
    const view = e.target.closest('button[data-view]')?.dataset.view;
    if (view && view !== state.view) {
      state.view = view;
      run();
      if (!e.target.closest('.dir-view')) $(`.dir-view [data-view="${view}"]`).focus();   // that button is gone
    }
    const b = e.target.closest('button[data-remove]');
    if (!b) return;
    const what = b.dataset.remove;
    const fromChips = chipList.contains(b);
    const index = fromChips ? [...chipList.querySelectorAll('button')].indexOf(b) : -1;
    if (what === 'q' || what === 'all') { state.q = ''; qInput.value = ''; }
    if (what === 'place' || what === 'all' || what === 'widen') { state.place = null; place.clear(); clearPlaceMsg(); }
    if (what === 'category' || what === 'all' || what === 'widen') state.category = '';
    if (what === 'open' || what === 'all') state.open = false;
    if (what === 'near') state.sort = 'relevance';
    run();
    // the button is gone: keep focus nearby (the next chip, or the results count)
    const buttons = [...chipList.querySelectorAll('button')];
    (fromChips && buttons[Math.min(index, buttons.length - 1)]) ? buttons[Math.min(index, buttons.length - 1)].focus() : countEl.focus();
  });

  renderCats(cats);
  revealActiveCat();
  if (quietly) {
    if (state.sort === 'distance') say('directory.nearFinding');
    const here = await quietly;
    if (signal.aborted) return;
    spot ??= here;
    if (state.sort === 'distance' && !spot) { state.sort = 'relevance'; problem = 'directory.nearTap'; }   // only the button may ask
  }
  ready = true;
  await run();
}
