// The Directory's results on a map. Loaded only when somebody taps "Map".
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { byDistance } from '../lib/distance.js';
import { t } from '../i18n/index.js';
import { cardGrid } from './card.js';
import { icon } from './icons.js';
import { loading, errorState, emptyState } from './layout.js';
import { tileMap } from './tile-map.js';

const PAGE = 60;    // the most search_businesses gives at once
const MOST = 300;   // pins; more would be slow on a phone, and a filter helps more
const FAR = 500;    // km; the map cannot show the visitor and the businesses together from further away
const PHILIPPINES = { lat: 12.2, lng: 122.6, zoom: 5 };

/** resultsMap(box, { signal }) -> { show(args, { signal, count, spot, empty }) }; the map stays when a filter changes. */
export function resultsMap(box, { signal: pageSignal }) {
  mount(box, html`<div class="dir-map__box"></div>
    <div class="dir-map__below" aria-live="polite"></div>`);
  const [frame, below] = box.children;
  let map = null;
  const say = (content) => mount(below, content);

  async function show(args, { signal, count, spot = null, empty }) {
    count.textContent = t('a11y.loading');
    count.classList.remove('sr-only');
    frame.setAttribute('aria-busy', 'true');
    if (!map) mount(frame, loading());
    try {
      const page = (n) => rpc('search_businesses', { ...args, p_on_map: true, p_limit: PAGE, p_offset: n * PAGE }, { signal });
      const { p_lat, p_lng, ...anywhere } = args;   // with a position the search leaves out those without a map location
      const [first, all] = await Promise.all([page(0),
        rpc('search_businesses', { ...anywhere, p_sort: 'name', p_limit: 1 }, { signal })]);
      const onMap = Number(first[0]?.total_count) || 0;
      const total = Number(all[0]?.total_count) || 0;
      const pages = Math.min(Math.ceil(onMap / PAGE), MOST / PAGE);
      const more = await Promise.all(Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => page(i + 1)));
      if (signal.aborted) return;
      frame.removeAttribute('aria-busy');

      const rows = [first, ...more].flat();
      const items = (spot ? byDistance(rows, spot) : rows).map((b) => ({ lat: Number(b.latitude), lng: Number(b.longitude), b }));
      frame.hidden = !items.length;
      if (!items.length) {
        count.textContent = t(total ? 'directory.emptyMapTitle' : 'directory.emptyTitle');
        count.classList.add('sr-only');
        // The list of Near me leaves them out too
        const showList = spot ? html`<button class="btn btn--dark" type="button" data-view="list" data-remove="near">${icon('layout-grid')}${t('directory.nearOff')}</button>`
          : html`<button class="btn btn--dark" type="button" data-view="list">${icon('layout-grid')}${t('directory.showList')}</button>`;
        say(total ? emptyState(t('directory.emptyMapTitle'), t(spot ? 'directory.emptyMapNear' : 'directory.emptyMapText'),
          html`<p>${showList}</p>`, { iconName: 'map' }) : empty);
        return;
      }
      count.textContent = t('directory.mapCount', { shown: items.length, total });
      if (!map) {
        map = await tileMap(frame, { label: t('directory.mapLabel'), view: PHILIPPINES, signal: pageSignal,
          pinLabel: (list) => (list.length === 1 ? list[0].b.name : t('directory.pinMany', { count: list.length })),
          onPin: (list) => {
            map.mark(list[0]);
            say(cardGrid(list.map((i) => i.b)));
            below.scrollIntoView({ block: 'nearest' });
          } });
        if (pageSignal.aborted || signal.aborted) return;
      }
      map.me(spot);
      map.mark(null);
      map.pins(items);
      // Near me: the closest few, with the visitor (unless they are in another country); otherwise everything
      const closest = items.slice(0, 5);
      map.fit(!spot ? items : items[0].b.km < FAR ? [spot, ...closest] : closest);
      const hidden = total - onMap;
      say(html`<p class="dir-map__hint">${icon('info')}<span>${t('directory.mapHint')}
        ${onMap > items.length ? t('directory.mapFirst', { count: items.length }) : ''}
        ${hidden > 0 ? t(spot ? 'directory.mapMissingNear' : 'directory.mapMissing', { count: hidden }) : ''}</span></p>`);
    } catch (err) {
      if (err.name === 'AbortError' || signal.aborted) return;
      console.error(err);
      frame.removeAttribute('aria-busy');
      frame.hidden = !map;
      count.textContent = '';
      say(errorState('map-retry'));
      below.querySelector('#map-retry').addEventListener('click', () => { frame.hidden = false; show(args, { signal, count, spot, empty }); });
    }
  }
  return { show };
}
