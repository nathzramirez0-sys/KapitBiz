// Homepage: dark hero with search (and a preview built from real listings on desktop),
// category strip, categories, featured rail, more to discover, provinces by island group,
// how it works, and the call to action. Every list comes from the database; nothing is invented.
import { html, mount } from '../lib/html.js';
import { rpc, getCategories, photoUrl } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { navigate } from '../lib/router.js';
import { placeLabel } from '../lib/format.js';
import { config } from '../config.js';
import { placeSearch } from '../components/place-search.js';
import { businessCard, rowCard, directoryRowCard, statusPill, statusDetail, businessCardSkeleton, rowCardSkeleton } from '../components/card.js';
import { ISLANDS, islandOf } from '../lib/islands.js';
import { categoryLook } from '../components/categories.js';
import { skeleton, skLine, skBox, times, logoMark } from '../components/layout.js';
import { icon } from '../components/icons.js';

const sectionHead = ({ id, eyebrow, title, text, link = '' }) => html`
  <div class="section-head">
    <div class="section-head__main">
      <p class="eyebrow" id="${id}-eyebrow">${eyebrow}</p>
      <h2 class="section-title" id="${id}">${title}</h2>
      <p class="section-sub" id="${id}-sub">${text}</p>
    </div>
    ${link}
  </div>`;

const arrowLink = (href, label) => html`<a class="link-arrow" href="${href}">${label}${icon('arrow-right')}</a>`;
const lookOf = (b) => categoryLook({ slug: b.category_slug, name: b.category_name });
const catHref = (c) => `/directory?category=${encodeURIComponent(c.slug)}`;

/** Desktop hero preview: the first listing as a card, the second as a mini row. Decorative (aria-hidden). */
function heroPreview(list) {
  const [first, second] = list;
  if (!first) return '';
  const look = lookOf(first);
  const img = photoUrl(first.thumb_path);
  const place = placeLabel(first.location_name, first.province_name, first.region_name);
  const area = first.province_name || first.region_name;
  const detail = statusDetail(first.hours);
  const badges = [
    first.is_featured ? html`<span class="badge badge--featured">${icon('sparkles')}${t('common.featured')}</span>` : '',
    first.is_sample ? html`<span class="badge badge--glass">${icon('info')}${t('common.sample')}</span>` : '',
  ].filter(Boolean);
  let row = '';
  if (second) {
    const look2 = lookOf(second);
    const place2 = placeLabel(second.location_name, second.province_name, second.region_name);
    const sub = [place2, second.is_sample ? t('common.sample') : ''].filter(Boolean).join(' · ');
    row = html`
      <div class="pv__row pv-glass">
        <span class="squircle squircle--sm ${look2.tone}">${icon(look2.icon)}</span>
        <span class="pv__row-text"><strong>${second.name}</strong>${sub ? html`<span>${sub}</span>` : ''}</span>
        ${statusPill(second.hours, { glass: true })}
      </div>`;
  }
  return html`
    <div class="pv__halo"></div>
    <div class="pv__query pv-glass">
      ${icon('search')}<span>${look.short}</span>
      ${area ? html`<span class="pv__query-sep"></span>${icon('map-pin')}<span class="pv__query-muted">${area}</span>` : ''}
    </div>
    <div class="pv__stack">
      <div class="pv__card">
        <div class="pv__cover cover ${look.tone}">
          ${img
            ? html`<img src="${img}" alt="" decoding="async" width="340" height="150">`
            : html`${icon(look.icon, 'cover__ghost')}<span class="cover__sticker">${icon(look.icon)}</span>`}
          ${badges.length ? html`<span class="pv__badges">${badges}</span>` : ''}
          ${statusPill(first.hours, { glass: true })}
        </div>
        <div class="pv__body">
          ${first.category_name ? html`<span class="pv__cat">${first.category_name}</span>` : ''}
          <strong class="pv__name">${first.name}</strong>
          ${place ? html`<span class="pv__loc">${icon('map-pin')}${place}</span>` : ''}
        </div>
      </div>
      ${detail ? html`<div class="pv__pill pv-glass">${icon('clock')}${detail}</div>` : ''}
      ${row}
    </div>`;
}

// ---- Skeletons while each section loads: the same grid, tile and card sizes as the content ----
const CAT_TILES = 14;          // the starting categories (components/categories.js)
const FEATURED_CARDS = 3;      // one desktop row
const MORE_ROWS = 6;           // five listings + the directory tile
const AREA_GROUPS = [9, 3, 2]; // provinces per island group (Luzon, Visayas, Mindanao)

const categoriesSkeleton = () => skeleton(html`<div class="cat-panel"><ul class="list-reset cat-grid">
  ${times(CAT_TILES, () => html`<li><span class="cat">${skBox('squircle')}<span class="cat__label">${skLine('', 80)}${skLine('', 50)}</span></span></li>`)}
</ul></div>`);
const featuredSkeleton = () => skeleton(html`<ul class="list-reset rail">${times(FEATURED_CARDS, () => html`<li>${businessCardSkeleton()}</li>`)}</ul>`);
const moreSkeleton = () => skeleton(html`<ul class="list-reset row-grid">${times(MORE_ROWS, () => html`<li>${rowCardSkeleton()}</li>`)}</ul>`);
const areasSkeleton = () => skeleton(html`<div class="provinces">${AREA_GROUPS.map((n) => html`<div class="prov-group">
  ${skLine('prov-group__title', 30)}
  <ul class="list-reset prov-list">${times(n, () => html`<li><span class="prov sk-row">${skLine('', 60)}${skBox('sk-pill')}</span></li>`)}</ul>
</div>`)}</div>`);

/** The four illustrated "How it works" cards. The illustrations are fixed; their text is in i18n. */
function howCards() {
  const steps = t('home.how');
  const art = t('home.howArt');
  const viz = [
    html`<div class="chat">
      <div class="chat__head">${logoMark()}<span><b>${config.brand.name}</b><small>${art.chatChannel}</small></span></div>
      <p class="bubble bubble--out">${art.chatOut}</p>
      <p class="bubble bubble--in">${art.chatIn}</p>
    </div>`,
    html`<div class="pick">
      <div class="pick__opt"><span class="pick__radio"></span><span class="pick__lines"><span class="sk sk--60"></span><span class="sk sk--30"></span></span></div>
      <div class="pick__opt is-on"><span class="pick__radio">${icon('check')}</span><span class="pick__lines"><span class="sk sk--80"></span><span class="sk sk--40"></span></span></div>
      <div class="pick__opt"><span class="pick__radio"></span><span class="pick__lines"><span class="sk sk--60"></span><span class="sk sk--30"></span></span></div>
    </div>`,
    html`<div class="live">
      <div class="live__top">
        <span class="squircle squircle--sm tone-brand">${icon('store')}</span>
        <span class="live__lines"><span class="sk sk--80"></span><span class="sk sk--40"></span></span>
        <span class="status status--open">${art.live}</span>
      </div>
      <div class="live__btns">
        <span class="live__btn live__btn--call">${icon('phone')}${art.call}</span>
        <span class="live__btn">${icon('message-circle')}${art.message}</span>
      </div>
    </div>`,
    html`<div class="flow">
      <div class="flow__step"><span class="flow__node">${icon('search')}</span><span class="flow__label">${art.flowSearch}</span></div>
      <span class="flow__line"></span>
      <div class="flow__step"><span class="flow__node">${icon('map-pin')}</span><span class="flow__label">${art.flowFind}</span></div>
      <span class="flow__line"></span>
      <div class="flow__step flow__step--end"><span class="flow__node">${icon('phone')}</span><span class="flow__label">${art.flowContact}</span></div>
    </div>`,
  ];
  return html`<ol class="list-reset how-grid">${viz.map((v, i) => {
    const s = (Array.isArray(steps) && steps[i]) || {};
    return html`<li class="how-card${i === 0 || i === 3 ? ' how-card--wide' : ''}">
      <div class="how-card__viz" aria-hidden="true">${v}</div>
      <div class="how-card__body">
        <p class="step-label"><span class="step-label__n">${s.n || String(i + 1).padStart(2, '0')}</span>${s.label || ''}</p>
        <h3 class="how-card__title">${s.title || ''}</h3>
        ${s.text ? html`<p class="how-card__text">${s.text}</p>` : ''}
      </div>
    </li>`;
  })}</ol>`;
}

export async function homePage({ signal }) {
  setPage({ title: t('meta.defaultTitle'), fullTitle: true, path: '/' });
  const main = document.getElementById('main');
  const popular = t('home.popular');
  mount(main, html`
    <section class="hero" aria-labelledby="hero-title">
      <div class="mesh" aria-hidden="true"></div>
      <div class="gridlines" aria-hidden="true"></div>
      <div class="container hero__inner">
        <div class="hero__copy">
          <p class="eyebrow-chip"><span class="eyebrow-chip__icon" aria-hidden="true">${icon('map-pin')}</span>${t('home.heroEyebrow')}</p>
          <h1 class="hero__title" id="hero-title">${t('home.heroTitle')} <span class="hero__accent">${t('home.heroTitleAccent')}</span></h1>
          <p class="hero__lead">${t('home.heroText')}</p>
          <form class="search" role="search" id="home-search">
            <div class="search__field">
              ${icon('search')}
              <div class="search__text">
                <label class="search__label" for="home-q">${t('search.whatLabel')}</label>
                <input class="search__input" id="home-q" name="q" type="search" placeholder="${t('search.whatPlaceholder')}" autocomplete="off" enterkeyhint="search">
              </div>
            </div>
            <div class="search__field">
              ${icon('map-pin')}
              <div class="search__text" id="home-place"></div>
            </div>
            <button class="btn btn--primary btn--lg search__btn" type="submit">${icon('search')}${t('common.search')}</button>
          </form>
          ${Array.isArray(popular) && popular.length ? html`<div class="popular">
            <span class="popular__label" id="popular-label">${t('home.popularLabel')}</span>
            <ul class="list-reset popular__list" aria-labelledby="popular-label">
              ${popular.map((p) => html`<li><a class="chip-dark" href="/directory?q=${encodeURIComponent(p)}">${icon('search')}${p}</a></li>`)}
            </ul>
          </div>` : ''}
        </div>
        <div class="hero__visual" id="home-preview" aria-hidden="true"><div class="pv__halo"></div></div>
      </div>
    </section>

    <nav class="catbar" aria-label="${t('a11y.categoriesNav')}">
      <ul class="list-reset catbar__list" id="home-catbar">
        <li><a class="catbar__item" href="/directory">${icon('layout-grid')}${t('categories.all')}</a></li>
      </ul>
    </nav>

    <section class="section" aria-labelledby="cat-title">
      <div class="container">
        ${sectionHead({ id: 'cat-title', eyebrow: t('home.categoriesEyebrow'), title: t('home.categoriesTitle'), text: t('home.categoriesText') })}
        <div id="home-categories">${categoriesSkeleton()}</div>
      </div>
    </section>

    <section class="section section--flush" aria-labelledby="feat-title">
      <div class="container">
        ${sectionHead({ id: 'feat-title', eyebrow: t('home.featuredEyebrow'), title: t('home.featuredTitle'), text: t('home.featuredText'),
          link: arrowLink('/directory', t('common.viewAll')) })}
        <div id="home-featured">${featuredSkeleton()}</div>
      </div>
    </section>

    <section class="section section--flush" aria-labelledby="more-title">
      <div class="container">
        ${sectionHead({ id: 'more-title', eyebrow: t('home.moreEyebrow'), title: t('home.moreTitle'), text: t('home.moreText') })}
        <div id="home-more">${moreSkeleton()}</div>
      </div>
    </section>

    <section class="section section--flush" aria-labelledby="area-title">
      <div class="container">
        ${sectionHead({ id: 'area-title', eyebrow: t('home.provincesEyebrow'), title: t('home.provincesTitle'), text: t('home.provincesText') })}
        <div id="home-areas">${areasSkeleton()}</div>
      </div>
    </section>

    <section class="section section--band" aria-labelledby="how-title">
      <div class="container">
        ${sectionHead({ id: 'how-title', eyebrow: t('home.howEyebrow'), title: t('home.howTitle'), text: t('home.howText'),
          link: arrowLink('/contact', t('home.howLink')) })}
        ${howCards()}
      </div>
    </section>

    <section class="section" aria-labelledby="cta-title">
      <div class="container">
        <div class="cta">
          <div>
            <p class="cta__kicker">${icon('megaphone')}${t('home.ctaKicker')}</p>
            <h2 class="cta__title" id="cta-title">${t('home.ctaTitle')}</h2>
            <p class="cta__text">${t('home.ctaText')}</p>
            <div class="cta__actions">
              <a class="btn btn--dark btn--lg" href="/contact">${t('home.ctaButton')}${icon('arrow-right')}</a>
              <a class="btn btn--light btn--lg" href="/packages">${t('home.ctaPackages')}</a>
            </div>
          </div>
          <div class="cta__art" aria-hidden="true">
            <span class="squircle squircle--lg tone-brand">${icon('store')}</span>
            <span class="squircle squircle--lg tone-events">${icon('megaphone')}</span>
            <span class="squircle squircle--lg tone-messenger">${icon('message-circle')}</span>
            <span class="cta__bubble">${t('home.ctaBubble')}</span>
          </div>
        </div>
      </div>
    </section>`);

  // ---- Search (same behaviour as before: a place alone opens its page) ----
  const place = placeSearch(main.querySelector('#home-place'), { labelClass: 'search__label', inputClass: 'search__input' });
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

  // Each section loads on its own; a failure shows a short message in that section only.
  const $ = (sel) => main.querySelector(sel);
  const section = (sel, fn) => fn().catch((err) => {
    if (signal.aborted) return;
    console.error(err);
    const el = $(sel);
    if (el) mount(el, html`<p class="muted">${t('common.errorBody')}</p>`);
  });
  // (its skeleton goes too: a hidden section never stays "loading")
  const hideSection = (sel) => { const el = $(sel); const s = el?.closest('section'); if (s) { mount(el, ''); s.hidden = true; } };

  // ---- Categories: the sticky strip and the tile grid (one cached request) ----
  section('#home-categories', async () => {
    const cats = await getCategories();
    if (signal.aborted) return;
    if (!cats.length) { hideSection('#home-categories'); return; }
    const looks = cats.map((c) => ({ c, look: categoryLook(c) }));
    $('#home-catbar').insertAdjacentHTML('beforeend', String(html`${looks.map(({ c, look }) => html`<li>
      <a class="catbar__item" href="${catHref(c)}" ${look.short !== c.name ? html`aria-label="${c.name}"` : ''}>${icon(look.icon)}${look.short}</a></li>`)}`));
    mount($('#home-categories'), html`<div class="cat-panel"><ul class="list-reset cat-grid">
      ${looks.map(({ c, look }) => html`<li><a class="cat" href="${catHref(c)}">
        <span class="squircle ${look.tone}" aria-hidden="true">${icon(look.icon)}</span><span class="cat__label">${c.name}</span></a></li>`)}
    </ul></div>`);
  });

  // ---- Featured (or "Recently added" when nothing is featured yet) ----
  const featured = (async () => {
    const list = await rpc('featured_businesses', { p_limit: 6 }, { signal });
    if (list.length) return { list, recent: false };
    const recent = await rpc('search_businesses', { p_sort: 'newest', p_limit: 6 }, { signal });
    return { list: recent.map((b) => ({ ...b, is_featured: false })), recent: true };
  })();
  featured.catch(() => {}); // each user of it handles the error

  section('#home-featured', async () => {
    const { list, recent } = await featured;
    if (signal.aborted) return;
    if (!list.length) { hideSection('#home-featured'); return; }
    if (recent) {
      $('#feat-title-eyebrow').textContent = t('home.recentEyebrow');
      $('#feat-title').textContent = t('home.recentTitle');
      $('#feat-title-sub').textContent = t('home.recentText');
    }
    mount($('#home-featured'), html`<ul class="list-reset rail">${list.map((b) => html`<li>${businessCard(b)}</li>`)}</ul>`);
  });

  featured.then(({ list }) => {
    if (signal.aborted) return;
    const box = $('#home-preview');
    if (!list.length) { box.hidden = true; return; }
    mount(box, heroPreview(list));
  }).catch(() => { if (!signal.aborted) $('#home-preview').hidden = true; });

  // ---- More to discover: newest listings not already shown above ----
  section('#home-more', async () => {
    const [shown, rows] = await Promise.all([
      featured.then((f) => f.list).catch(() => []),
      rpc('search_businesses', { p_sort: 'newest', p_limit: 30 }, { signal }),
    ]);
    if (signal.aborted) return;
    const skip = new Set(shown.map((b) => b.id));
    const more = rows.filter((b) => !b.is_featured && !skip.has(b.id)).slice(0, 5);
    if (!more.length) { hideSection('#home-more'); return; }
    mount($('#home-more'), html`<ul class="list-reset row-grid">
      ${more.map((b) => html`<li>${rowCard(b)}</li>`)}
      <li>${directoryRowCard(t('home.moreAllTitle'), t('home.moreAllText'))}</li>
    </ul>`);
  });

  // ---- Provinces with listings, grouped by island ----
  section('#home-areas', async () => {
    const areas = await rpc('browse_areas', {}, { signal });
    if (signal.aborted) return;
    const groups = ISLANDS.map((key) => ({
      key,
      areas: areas.filter((a) => islandOf(a.region_name) === key)
        .sort((x, y) => String(x.area_name).localeCompare(String(y.area_name), config.site.locale)),
    })).filter((g) => g.areas.length);
    if (!groups.length) { mount($('#home-areas'), html`<p class="muted">${t('home.provincesEmpty')}</p>`); return; }
    mount($('#home-areas'), html`<div class="provinces">${groups.map((g) => html`
      <div class="prov-group">
        <h3 class="prov-group__title">${icon('map-pin')}${t(`home.islands.${g.key}`)}</h3>
        <ul class="list-reset prov-list">${g.areas.map((a) => {
          const n = Number(a.listing_count) || 0;
          return html`<li><a class="prov" href="/${encodeURIComponent(a.area_slug)}">
            <span class="prov__name">${a.area_name}</span>
            <span class="prov__count">${n}<span class="sr-only"> ${n === 1 ? t('common.listingWord') : t('common.listingsWord')}</span></span></a></li>`;
        })}</ul>
      </div>`)}</div>`);
  });
}
