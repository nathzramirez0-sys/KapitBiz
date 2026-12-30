// Listing results with "Load more", shared by the Directory and place pages.
import { html, mount, append } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { config } from '../config.js';
import { t } from '../i18n/index.js';
import { resultCard } from './card.js';
import { icon } from './icons.js';
import { loading, errorState, emptyState } from './layout.js';

/** Grey stand-ins with the shape of a result card while the first page loads (decorative). */
const placeholders = (n) => html`${Array.from({ length: n }, () => html`
  <li class="results-grid__placeholder" aria-hidden="true">
    <div class="biz-card biz-card--result biz-card--skeleton">
      <div class="biz-card__media"></div>
      <div class="biz-card__body">
        <span class="sk sk--40"></span><span class="sk sk--80 sk--title"></span><span class="sk sk--60"></span>
        <span class="sk sk--30 sk--foot"></span>
      </div>
    </div>
  </li>`)}`;

/** The placeholder grid on its own, for a page to draw before it can start the search
 *  (showResults replaces it: placeholders never count as results to keep). */
export const resultsPlaceholder = (n = 6) => html`<ul class="list-reset card-grid results-grid" data-grid>${placeholders(n)}</ul>`;

const countText = (shown, total) => (total === 1 ? t('directory.showingOne') : t('directory.showing', { shown, total }));

/** Write the count line. hidden: announced (aria-live) and focusable, but not shown, because the
 *  empty state below already says it on screen. */
const setCount = (el, text, { hidden = false } = {}) => {
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('sr-only', hidden);
};

/**
 * showResults(container, args, options) -> Promise<{ total, none }>; none: the search worked and nothing matches
 * args are search_businesses parameters (p_q, p_region_id, ...).
 * options:
 *   signal  aborts the requests (a newer search or leaving the page)
 *   empty   what to show when nothing matches (default: a generic "No businesses found")
 *   emptyTitle  the same in a few words, for screen readers
 *   count   an element the page keeps for "Showing 24 of 60 businesses" (aria-live). Without it,
 *           the count is drawn at the top of the container.
 *   keep    when the container already shows results, keep them (dimmed, aria-busy) until the
 *           new ones arrive, so the page does not jump when a filter changes
 *   arrange (rows) => rows, the order of all results loaded so far (Near me puts them in exact order)
 *   pageSize  how many to load at a time
 *   card    the card for one listing, as html`` (default: resultCard)
 */
export async function showResults(container, args, { signal, empty, emptyTitle = t('directory.emptyTitle'), count = null, keep = false, arrange = null, pageSize = config.site.pageSize, card = resultCard } = {}) {
  let offset = 0;
  let total = 0;
  let none = false;
  let loaded = [];
  let grid; let status; let more; let moreText; let countEl = count;

  const build = () => {
    mount(container, html`
      ${count ? '' : html`<p class="results-count" aria-live="polite"></p>`}
      <ul class="list-reset card-grid results-grid" data-grid></ul>
      <div class="results-status"></div>
      <div class="results-more" hidden>
        <p class="results-more__text"></p>
        <button class="btn btn--lg results-more__btn" type="button">${t('common.loadMore')}${icon('chevron-down')}</button>
      </div>`);
    grid = container.querySelector('[data-grid]');
    status = container.querySelector('.results-status');
    more = container.querySelector('.results-more');
    moreText = container.querySelector('.results-more__text');
    if (!count) countEl = container.querySelector('.results-count');
    more.querySelector('button').addEventListener('click', loadPage);
  };
  const settle = () => { container.classList.remove('is-updating'); container.removeAttribute('aria-busy'); };

  // Keep the current results on screen while the new ones load, or draw placeholders
  const busy = keep && container.querySelector('[data-grid] > li:not([aria-hidden])');
  if (busy) {
    container.classList.add('is-updating');
    container.setAttribute('aria-busy', 'true');
    container.querySelector('.results-more')?.setAttribute('hidden', '');
  } else {
    build();
    mount(grid, placeholders(Math.min(pageSize, 6)));
  }
  setCount(countEl, t('a11y.loading'));

  async function loadPage() {
    const first = offset === 0;
    if (grid && !grid.querySelector('.results-grid__placeholder')) {
      more.hidden = true;
      mount(status, loading());
    }
    try {
      const rows = await rpc('search_businesses', { ...args, p_limit: pageSize, p_offset: offset }, { signal });
      if (signal?.aborted) return;
      if (first) {
        if (busy || !grid) build();
        settle();
        grid.replaceChildren();
      }
      total = rows.length ? Number(rows[0].total_count) : (first ? 0 : offset);
      const items = (list) => html`${list.map((b) => html`<li>${card(b)}</li>`)}`;
      let firstNew = grid.children.length;
      if (arrange) {
        loaded = arrange([...loaded, ...rows]);
        const fresh = new Set(rows.map((b) => b.id));
        firstNew = firstNew && loaded.findIndex((b) => fresh.has(b.id));
        mount(grid, items(loaded));
      } else append(grid, items(rows));
      offset += rows.length;
      status.replaceChildren();
      none = total === 0;
      if (none) {
        setCount(countEl, emptyTitle, { hidden: true });
        mount(status, empty || emptyState(emptyTitle, t('directory.emptyText')));
        return;
      }
      setCount(countEl, countText(offset, total));
      moreText.textContent = countText(offset, total);
      more.hidden = offset >= total;
      // keep keyboard users in place after "Load more"
      if (!first) grid.children[firstNew]?.querySelector('a')?.focus({ preventScroll: true });
    } catch (err) {
      if (err.name === 'AbortError' || signal?.aborted) return;
      console.error(err);
      if (first) {
        if (busy || !grid) build();
        settle();
        grid.replaceChildren();
        setCount(countEl, '');
      }
      mount(status, errorState('results-retry'));
      status.querySelector('#results-retry').addEventListener('click', () => {
        status.querySelector('#results-retry').disabled = true;
        loadPage();
      });
    }
  }
  await loadPage();
  return { get total() { return total; }, get none() { return none; } };
}
