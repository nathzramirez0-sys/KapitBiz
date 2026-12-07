import { html, mount } from '../lib/html.js';
import { rpc, getCategories } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { navigate } from '../lib/router.js';
import { placeSearch } from '../components/place-search.js';
import { cardGrid } from '../components/card.js';
import { loading } from '../components/layout.js';

export async function homePage({ signal }) {
  setPage({ title: t('meta.defaultTitle'), fullTitle: true, path: '/' });
  const main = document.getElementById('main');
  mount(main, html`
    <section class="hero">
      <div class="container">
        <h1>${t('home.heroTitle')}</h1>
        <p class="hero-text">${t('home.heroText')}</p>
        <form class="search-panel" role="search" id="home-search">
          <div class="field">
            <label for="home-q" class="field-label">${t('search.whatLabel')}</label>
            <input id="home-q" name="q" class="input" type="search" placeholder="${t('search.whatPlaceholder')}" enterkeyhint="search">
          </div>
          <div class="field" id="home-place"></div>
          <button class="btn btn-primary btn-block" type="submit">${t('common.search')}</button>
        </form>
      </div>
    </section>
    <div class="container">
      <section class="section" aria-labelledby="cat-title">
        <h2 id="cat-title" class="section-title">${t('home.categoriesTitle')}</h2>
        <div id="home-categories">${loading()}</div>
      </section>
      <section class="section" aria-labelledby="area-title">
        <h2 id="area-title" class="section-title">${t('home.provincesTitle')}</h2>
        <div id="home-areas">${loading()}</div>
      </section>
      <section class="section" aria-labelledby="feat-title">
        <h2 id="feat-title" class="section-title">${t('home.featuredTitle')}</h2>
        <div id="home-featured">${loading()}</div>
      </section>
      <section class="section cta-band">
        <div>
          <h2>${t('home.ctaTitle')}</h2>
          <p>${t('home.ctaText')}</p>
        </div>
        <div class="cta-actions">
          <a class="btn btn-accent" href="/contact">${t('home.ctaButton')}</a>
          <a class="btn btn-ghost" href="/packages">${t('home.ctaPackages')}</a>
        </div>
      </section>
    </div>`);

  const place = placeSearch(main.querySelector('#home-place'));
  main.querySelector('#home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = main.querySelector('#home-q').value.trim();
    const p = place.value;
    if (p && !q) {
      navigate(p.kind === 'city' ? `/${p.area_slug}/${p.slug}` : `/${p.area_slug}`);
      return;
    }
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (p?.kind === 'city') params.set('city', p.id);
    if (p?.kind === 'province') params.set('province', p.area_slug);
    if (p?.kind === 'region') params.set('region', p.area_slug);
    navigate(`/directory${params.toString() ? `?${params}` : ''}`);
  });

  const section = (id, fn) => fn().catch((err) => {
    if (signal.aborted) return;
    console.error(err);
    const el = main.querySelector(id);
    if (el) mount(el, html`<p class="muted">${t('common.errorBody')}</p>`);
  });

  section('#home-categories', async () => {
    const cats = await getCategories();
    if (signal.aborted) return;
    mount(main.querySelector('#home-categories'), html`<ul class="tile-grid">
      ${cats.map((c) => html`<li><a class="tile" href="/directory?category=${encodeURIComponent(c.slug)}">
        <span class="tile-icon" aria-hidden="true">${c.icon || '📌'}</span><span>${c.name}</span></a></li>`)}
    </ul>`);
  });

  section('#home-areas', async () => {
    const areas = await rpc('browse_areas', {}, { signal });
    if (signal.aborted) return;
    mount(main.querySelector('#home-areas'), areas.length
      ? html`<ul class="chip-list">${areas.map((a) => html`<li><a class="chip" href="/${encodeURIComponent(a.area_slug)}">
          ${a.area_name} <span class="chip-count">${a.listing_count}</span></a></li>`)}</ul>`
      : html`<p class="muted">${t('home.provincesEmpty')}</p>`);
  });

  section('#home-featured', async () => {
    let list = await rpc('featured_businesses', { p_limit: 6 }, { signal });
    if (!list.length) {
      list = await rpc('search_businesses', { p_sort: 'newest', p_limit: 6 }, { signal });
      list = list.map((b) => ({ ...b, is_featured: false }));
      main.querySelector('#feat-title').textContent = t('home.recentTitle');
    }
    if (signal.aborted) return;
    const el = main.querySelector('#home-featured');
    if (!list.length) { el.closest('section').hidden = true; return; }
    mount(el, html`${cardGrid(list)}<p class="section-more"><a href="/directory">${t('common.viewAll')} →</a></p>`);
  });

}
