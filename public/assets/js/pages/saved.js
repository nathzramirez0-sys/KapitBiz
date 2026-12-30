// /saved: the businesses this visitor saved with the heart. The list is in their browser (lib/saved.js); the
// details come fresh from the database, so an ended listing is not shown.
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { savedIds, forget } from '../lib/saved.js';
import { cardGrid } from '../components/card.js';
import { resultsPlaceholder } from '../components/results.js';
import { emptyState, errorState } from '../components/layout.js';
import { icon } from '../components/icons.js';
import { pageHead } from './info.js';

const PAGE = 60;   // the most search_businesses gives at once

export async function savedPage({ signal }) {
  setPage({ title: t('saved.title'), path: '/saved', noindex: true });
  const main = document.getElementById('main');
  const ids = savedIds();
  mount(main, html`${pageHead({ title: t('saved.title'), lead: t('saved.lead') })}
    <div class="container page info-body"><div id="saved">${ids.length ? resultsPlaceholder(Math.min(ids.length, 6)) : ''}</div></div>`);
  const box = main.querySelector('#saved');
  const none = () => mount(box, emptyState(t('saved.emptyTitle'), t('saved.emptyText'),
    html`<p><a class="btn btn--dark" href="/directory">${icon('search')}${t('common.backToDirectory')}</a></p>`, { iconName: 'heart' }));
  if (!ids.length) { none(); return; }

  let rows;
  try {
    const parts = Array.from({ length: Math.ceil(ids.length / PAGE) }, (_, i) => ids.slice(i * PAGE, (i + 1) * PAGE));
    rows = (await Promise.all(parts.map((p_ids) => rpc('search_businesses', { p_ids, p_limit: PAGE }, { signal })))).flat();
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    mount(box, errorState('saved-retry'));
    box.querySelector('#saved-retry').addEventListener('click', () => savedPage({ signal }));
    return;
  }
  if (signal.aborted) return;
  const byId = new Map(rows.map((b) => [b.id, b]));
  const gone = ids.filter((id) => !byId.has(id));
  const draw = () => mount(box, html`
    ${byId.size ? cardGrid(ids.filter((id) => byId.has(id)).map((id) => byId.get(id))) : ''}
    ${gone.length ? html`<p class="saved-gone">${icon('info')}<span>${gone.length === 1 ? t('saved.goneOne') : t('saved.gone', { count: gone.length })}</span>
      <button class="btn" type="button" id="saved-forget">${t('saved.forget')}</button></p>` : ''}`);
  draw();
  box.addEventListener('click', (e) => {
    if (!e.target.closest('#saved-forget')) return;
    forget(gone.splice(0));
    if (byId.size) draw(); else none();
    main.focus({ preventScroll: true });
  }, { signal });
}
