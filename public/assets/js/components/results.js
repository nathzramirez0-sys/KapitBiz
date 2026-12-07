// Listing results with "Load more", shared by the Directory and place pages.
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { config } from '../config.js';
import { t } from '../i18n/index.js';
import { businessCard } from './card.js';
import { loading, errorState, emptyState } from './layout.js';

/**
 * showResults(container, args, { signal, empty }) -> Promise<{ total }>
 * args are search_businesses parameters (p_q, p_region_id, ...).
 */
export async function showResults(container, args, { signal, empty } = {}) {
  const pageSize = config.site.pageSize;
  let offset = 0;
  let total = 0;
  mount(container, html`
    <p class="results-count muted" aria-live="polite"></p>
    <div class="card-grid" data-grid></div>
    <div class="results-status">${loading()}</div>
    <div class="results-more"><button class="btn btn-ghost" type="button" hidden>${t('common.loadMore')}</button></div>`);
  const grid = container.querySelector('[data-grid]');
  const status = container.querySelector('.results-status');
  const more = container.querySelector('.results-more button');
  const count = container.querySelector('.results-count');

  async function loadPage() {
    more.hidden = true;
    mount(status, loading());
    try {
      const rows = await rpc('search_businesses', { ...args, p_limit: pageSize, p_offset: offset }, { signal });
      if (signal?.aborted) return;
      total = rows.length ? Number(rows[0].total_count) : (offset === 0 ? 0 : total);
      const firstNew = grid.children.length;
      grid.insertAdjacentHTML('beforeend', rows.map((b) => String(businessCard(b))).join(''));
      offset += rows.length;
      status.innerHTML = '';
      if (total === 0) {
        count.textContent = '';
        mount(status, empty || emptyState(t('directory.emptyTitle'), t('directory.emptyText')));
        return;
      }
      count.textContent = total === 1 ? t('directory.showingOne') : t('directory.showing', { shown: offset, total });
      more.hidden = offset >= total;
      // keep keyboard users in place after "Load more"
      if (firstNew > 0) grid.children[firstNew]?.querySelector('a')?.focus({ preventScroll: true });
    } catch (err) {
      if (err.name === 'AbortError' || signal?.aborted) return;
      console.error(err);
      mount(status, errorState('results-retry'));
      status.querySelector('#results-retry').addEventListener('click', loadPage);
    }
  }
  more.addEventListener('click', loadPage);
  await loadPage();
  return { get total() { return total; } };
}
