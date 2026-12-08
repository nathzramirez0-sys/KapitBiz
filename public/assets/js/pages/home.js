import { html, mount } from '../lib/html.js';
import { rpc, getCategories } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { navigate } from '../lib/router.js';
import { placeSearch } from '../components/place-search.js';
import { cardGrid } from '../components/card.js';
import { loading } from '../components/layout.js';
import { icon } from '../components/icons.js';

const sectionHead = (id, title, text, link = '') => html`
  <div class="sec-head">
    <div>
      <h2 id="${id}" class="section-title">${title}</h2>
      <p class="sec-sub" id="${id}-sub">${text}</p>
    </div>
    ${link}
  </div>`;

export async function homePage({ signal }) {
  setPage({ title: t('meta.defaultTitle'), fullTitle: true, path: '/' });
  const main = document.getElementById('main');
  const popular = t('home.popular');
  mount(main, html`
    <section class="hero">
      <div class="container hero-inner">
        <p class="hero-eyebrow"><span class="hero-dot" aria-hidden="true"></span>${t('home.heroEyebrow')}</p>
        <h1>${t('home.heroTitle')} <span class="hero-accent">${t('home.heroTitleAccent')}</span></h1>
        <p class="hero-text">${t('home.heroText')}</p>
        <form class="search-bar" role="search" id="home-search">
          <div class="search-seg">
            <span class="seg-icon">${icon('search')}</span>
            <label for="home-q" class="field-label">${t('search.whatLabel')}</label>
            <input id="home-q" name="q" class="input" type="search" placeholder="${t('search.whatPlaceholder')}" enterkeyhint="search">
          </div>
          <div class="search-seg">
            <span class="seg-icon">${icon('pin')}</span>
            <div id="home-place"></div>
          </div>
          <button class="btn btn-accent search-go" type="submit">${icon('search')}<span>${t('common.search')}</span></button>
        </form>
        ${Array.isArray(popular) && popular.length ? html`<p class="hero-popular"><span>${t('home.popularLabel')}</span>
          ${popular.map((p) => html`<a href="/directory?q=${encodeURIComponent(p)}">${p}</a>`)}</p>` : ''}
      </div>
    </section>
    <div class="container">
      <section class="section" aria-labelledby="cat-title">
        ${sectionHead('cat-title', t('home.categoriesTitle'), t('home.categoriesText'))}
        <div id="home-categories">${loading()}</div>
      </section>
      <section class="section" aria-labelledby="feat-title">
        ${sectionHead('feat-title', t('home.featuredTitle'), t('home.featuredText'),
          html`<a class="sec-link" href="/directory">${t('common.viewAll')} ${icon('arrow')}</a>`)}
        <div id="home-featured">${loading()}</div>
      </section>
      <section class="section" aria-labelledby="area-title">
        ${sectionHead('area-title', t('home.provincesTitle'), t('home.provincesText'))}
        <div id="home-areas">${loading()}</div>
      </section>
      <section class="section cta-band">
        <div>
          <h2>${t('home.ctaTitle')}</h2>
          <p>${t('home.ctaText')}</p>
        </div>
        <div class="cta-actions">
          <a class="btn btn-accent" href="/contact">${t('home.ctaButton')} ${icon('arrow')}</a>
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
        <span class="tile-icon" aria-hidden="true">${c.icon || '📌'}</span><span class="tile-name">${c.name}</span></a></li>`)}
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
      main.querySelector('#feat-title-sub').textContent = t('home.recentText');
    }
    if (signal.aborted) return;
    const el = main.querySelector('#home-featured');
    if (!list.length) { el.closest('section').hidden = true; return; }
    mount(el, cardGrid(list));
  });
}
