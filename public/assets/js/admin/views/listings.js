import { sb, must, mustCount, listingState, manilaToday, addDays } from '../sb.js';
import { html, mount, statePill, fmtDate, errorBox, pageHead, emptyBox, icon } from '../ui.js';
import { placeSearch } from '../../components/place-search.js';
import { openRenew } from './renew.js';
import { missingText } from '../missing.js';
import { loadCounts, countsText } from '../counts.js';

const PAGE = 50;
const SCOPE = { city: 'its city', province: 'its province', nationwide: 'nationwide' };
const opt = (v, label, sel) => html`<option value="${v}" ${String(sel) === String(v) ? 'selected' : ''}>${label}</option>`;

export default async function listings(el, { query }) {
  const f = {
    q: query.get('q') || '', state: query.get('state') || '', pkg: query.get('pkg') || '', cat: query.get('cat') || '',
    region: query.get('region') || '', province: query.get('province') || '', city: null,
    expiry: query.get('expiry') || '', sort: query.get('sort') || 'expiry', page: 0,
  };
  const [cats, pkgs, regions, provinces, stats] = await Promise.all([
    must(sb.from('categories').select('id,name').order('sort_order')),
    must(sb.from('packages').select('id,name').order('sort_order')),
    must(sb.from('regions').select('id,name').order('sort_order')),
    must(sb.from('provinces').select('id,name,region_id').order('name')),
    must(sb.rpc('admin_stats')).catch(() => null),   // only for the numbers on the status buttons
  ]);

  // Status buttons with how many there are of each. Sample is shown only while there are samples, and Incomplete
  // (drafts and running listings that lack photos, hours, a map location...) while there are any.
  const TABS = [['', 'All', null], ['live', 'Live', stats?.live], ['expiring', 'Ending in 7 days', stats?.expiring_7], ['expired', 'Expired', stats?.expired],
    ['draft', 'Drafts', stats?.drafts], ...(stats?.incomplete || f.state === 'missing' ? [['missing', 'Incomplete', stats?.incomplete]] : []), ['hidden', 'Hidden', stats?.hidden], ...(stats?.samples || f.state === 'sample' ? [['sample', 'Samples', stats?.samples]] : [])];

  mount(el, html`${pageHead('Listings')}
    <div class="sheet"><form class="filters" id="lf" role="search">
      <div class="filters__top">
        <div class="search">${icon('search')}<label class="sr-only" for="lf-q">Search name</label>
          <input id="lf-q" class="input" type="search" placeholder="Search name" value="${f.q}"></div>
        <button class="btn" type="button" id="lf-more" aria-expanded="false" aria-controls="lf-panel">${icon('sliders-horizontal')}Filters<span class="count" id="lf-n" hidden></span></button>
      </div>
      <div class="tabs" role="group" aria-label="Status">${TABS.map(([v, label, n]) => html`<button type="button" class="tab" data-state="${v}" aria-pressed="${f.state === v}">${label}${n == null ? '' : html` <span>${n}</span>`}</button>`)}</div>
      <div class="panel filters__panel" id="lf-panel" hidden>
        <div class="filters__grid">
          <div class="field"><label class="field-label" for="lf-sort">Sort by</label><select id="lf-sort" class="input">
            ${opt('expiry', 'Expiry date (soonest first)', f.sort)}${opt('expiry_desc', 'Expiry date (latest first)', f.sort)}
            ${opt('newest', 'Newest', f.sort)}${opt('name', 'Name', f.sort)}</select></div>
          <div class="field"><label class="field-label" for="lf-expiry">Expiry</label><select id="lf-expiry" class="input">
            ${opt('', 'Any', f.expiry)}${opt('7', 'Within 7 days', f.expiry)}${opt('30', 'Within 30 days', f.expiry)}
            ${opt('past', 'Already passed', f.expiry)}${opt('none', 'No expiry date', f.expiry)}</select></div>
          <div class="field"><label class="field-label" for="lf-pkg">Package</label><select id="lf-pkg" class="input">
            ${opt('', 'All', f.pkg)}${pkgs.map((p) => opt(p.id, p.name, f.pkg))}</select></div>
          <div class="field"><label class="field-label" for="lf-cat">Category</label><select id="lf-cat" class="input">
            ${opt('', 'All', f.cat)}${cats.map((c) => opt(c.id, c.name, f.cat))}</select></div>
          <div class="field"><label class="field-label" for="lf-region">Region</label><select id="lf-region" class="input">
            ${opt('', 'All', f.region)}${regions.map((r) => opt(r.id, r.name, f.region))}</select></div>
          <div class="field"><label class="field-label" for="lf-province">Province</label><select id="lf-province" class="input"></select></div>
          <div class="field" id="lf-city"></div>
        </div>
        <button class="btn btn-ghost btn-small" type="button" id="lf-clear">Clear filters</button>
      </div>
    </form>
    <div id="lt"></div></div>`);

  const $ = (s) => el.querySelector(s);
  const fillProvinces = () => {
    const list = f.region ? provinces.filter((p) => String(p.region_id) === String(f.region)) : provinces;
    mount($('#lf-province'), html`${opt('', 'All', f.province)}${list.map((p) => opt(p.id, p.name, f.province))}`);
  };
  fillProvinces();
  const city = placeSearch($('#lf-city'), {
    label: 'City / Municipality', placeholder: 'Type a town…', kinds: ['city'],
    fetcher: (q) => must(sb.rpc('search_places', { p_q: q, p_limit: 25 })),
    onSelect: (p) => { f.city = p?.id ?? null; f.page = 0; load(); },
  });

  // How many filters inside the closed panel are in use (sorting is not a filter)
  const showUsed = () => {
    const n = [f.expiry, f.pkg, f.cat, f.region, f.province, f.city].filter(Boolean).length;
    $('#lf-n').hidden = !n;
    mount($('#lf-n'), html`${n}<span class="sr-only"> in use</span>`);
    el.querySelectorAll('[data-state]').forEach((t) => t.setAttribute('aria-pressed', String(t.dataset.state === f.state)));
  };

  // After a renewal the numbers on the status buttons change too
  const STAT = { live: 'live', expiring: 'expiring_7', expired: 'expired', draft: 'drafts', hidden: 'hidden', sample: 'samples', missing: 'incomplete' };
  const recount = async () => {
    const now = await must(sb.rpc('admin_stats')).catch(() => null);
    if (now) el.querySelectorAll('[data-state] span').forEach((n) => { n.textContent = now[STAT[n.parentElement.dataset.state]]; });
  };

  let turn = 0;
  async function load() {
    const box = $('#lt');
    const mine = ++turn;
    showUsed();
    const today = manilaToday();
    let q = sb.from('businesses').select(
      'id, slug, name, status, starts_at, expires_at, is_featured, featured_scope, is_sample, created_at, package_id, missing_info,'
      + ' category:categories!category_id(name), location:locations!location_id(name), province:provinces!province_id(name), region:regions!region_id(name), package:packages!package_id(name, price_php, duration_months)',
      { count: 'exact' },
    );
    if (f.q) q = q.ilike('name', `%${f.q.replace(/[%_]/g, '')}%`);
    if (f.state === 'live') q = q.eq('status', 'active').or(`expires_at.is.null,expires_at.gte.${today}`).or(`starts_at.is.null,starts_at.lte.${today}`);
    if (f.state === 'expiring') q = q.eq('status', 'active').gte('expires_at', today).lte('expires_at', addDays(today, 7));
    if (f.state === 'expired') q = q.eq('status', 'active').lt('expires_at', today);
    if (f.state === 'draft' || f.state === 'hidden') q = q.eq('status', f.state);
    if (f.state === 'sample') q = q.eq('is_sample', true);
    // The same as admin_stats() counts
    if (f.state === 'missing') q = q.in('status', ['draft', 'active']).or(`expires_at.is.null,expires_at.gte.${today}`).neq('missing_info', '{}');
    if (f.expiry === '7' || f.expiry === '30') q = q.gte('expires_at', today).lte('expires_at', addDays(today, Number(f.expiry)));
    if (f.expiry === 'past') q = q.lt('expires_at', today);
    if (f.expiry === 'none') q = q.is('expires_at', null);
    if (f.pkg) q = q.eq('package_id', f.pkg);
    if (f.cat) q = q.eq('category_id', f.cat);
    if (f.region) q = q.eq('region_id', f.region);
    if (f.province) q = q.eq('province_id', f.province);
    if (f.city) q = q.eq('location_id', f.city);
    if (f.sort === 'expiry') q = q.order('expires_at', { ascending: true, nullsFirst: false });
    if (f.sort === 'expiry_desc') q = q.order('expires_at', { ascending: false, nullsFirst: false });
    if (f.sort === 'newest') q = q.order('created_at', { ascending: false });
    q = q.order('name').range(f.page * PAGE, f.page * PAGE + PAGE - 1);

    try {
      const { data, count } = await mustCount(q);
      const seen = await loadCounts(data.map((b) => b.id)).catch(() => new Map());   // the list also works without them
      if (mine !== turn) return;   // a newer search is already running
      const pages = Math.max(1, Math.ceil(count / PAGE));
      mount(box, html`
        <p class="muted result-count" role="status">${count} listing${count === 1 ? '' : 's'}</p>
        ${data.length ? html`<section class="panel panel--table"><table class="table stack stack--listing">
          <thead><tr><th>Business</th><th>Location</th><th>Package</th><th>Status</th><th>Ends</th><th><span class="sr-only">Actions</span></th></tr></thead>
          <tbody>${data.map((b) => { const state = listingState(b, today); const onSite = state.key === 'live' || state.key === 'expiring'; return html`<tr>
            <td class="c-name"><a href="#/listings/${b.id}">${b.name}</a>
              <div class="muted small">${b.category?.name}${b.is_featured ? html` · <span class="star">★ Featured</span> (${SCOPE[b.featured_scope] || b.featured_scope})` : ''}${b.is_sample ? ' · Sample' : ''}</div>
              ${seen.has(b.id) ? html`<div class="muted small">${countsText(seen.get(b.id))} in 30 days</div>` : ''}
              ${b.missing_info?.length && state.key !== 'expired' && state.key !== 'hidden' ? html`<div class="small c-missing">Missing: ${missingText(b.missing_info)}</div>` : ''}</td>
            <td>${b.location?.name}<span class="muted small c-area">${b.province?.name || b.region?.name}</span></td>
            <td data-l="Package">${b.package?.name || '—'}</td>
            <td class="c-status">${statePill(state)}</td>
            <td class="c-date" data-l="Ends">${fmtDate(b.expires_at)}</td>
            <td class="c-act"><div class="row-actions">
              <button class="btn btn-small ${state.key === 'expired' || state.key === 'expiring' ? 'btn-primary' : 'btn-soft'}" type="button" data-renew="${b.id}">Renew<span class="sr-only"> ${b.name}</span></button>
              <a class="btn btn-ghost btn-small" href="#/listings/${b.id}">Edit<span class="sr-only"> ${b.name}</span></a>
              ${onSite ? html`<a class="btn btn-ghost btn-small" href="/b/${b.slug}" target="_blank" rel="noopener">View<span class="sr-only"> ${b.name} on the site</span></a>` : ''}
            </div></td></tr>`; })}</tbody></table></section>
          ${pages > 1 ? html`<div class="pager">
            <button class="btn btn-ghost btn-small" type="button" id="prev" ${f.page === 0 ? 'disabled' : ''}>${icon('chevron-left')}Previous</button>
            <span class="muted">Page ${f.page + 1} of ${pages}</span>
            <button class="btn btn-ghost btn-small" type="button" id="next" ${f.page + 1 >= pages ? 'disabled' : ''}>Next${icon('chevron-right')}</button>
          </div>` : ''}`
          : emptyBox('search-x', 'No listings here', 'Try another status, or clear the filters.')}`);
      box.querySelector('#prev')?.addEventListener('click', () => { f.page -= 1; load(); });
      box.querySelector('#next')?.addEventListener('click', () => { f.page += 1; load(); });
      box.querySelectorAll('[data-renew]').forEach((btn) => btn.addEventListener('click', async () => {
        const b = data.find((x) => x.id === btn.dataset.renew);
        if (await openRenew(b)) { load(); recount(); }
      }));
    } catch (err) {
      if (mine === turn) mount(box, errorBox(err));
    }
  }

  let timer;
  $('#lf-q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value.trim(); f.page = 0; load(); }, 300); });
  $('#lf').addEventListener('submit', (e) => e.preventDefault());
  for (const [id, key] of [['#lf-expiry', 'expiry'], ['#lf-pkg', 'pkg'], ['#lf-cat', 'cat'], ['#lf-province', 'province'], ['#lf-sort', 'sort']]) {
    $(id).addEventListener('change', (e) => { f[key] = e.target.value; f.page = 0; load(); });
  }
  $('#lf-region').addEventListener('change', (e) => { f.region = e.target.value; f.province = ''; fillProvinces(); f.page = 0; load(); });
  el.querySelectorAll('[data-state]').forEach((t) => t.addEventListener('click', () => { f.state = t.dataset.state; f.page = 0; load(); }));
  const more = $('#lf-more');
  more.addEventListener('click', () => {
    const open = $('#lf-panel').hidden;
    $('#lf-panel').hidden = !open;
    more.setAttribute('aria-expanded', String(open));
  });
  $('#lf-clear').addEventListener('click', () => {
    Object.assign(f, { expiry: '', pkg: '', cat: '', region: '', province: '', city: null, page: 0 });
    for (const id of ['#lf-expiry', '#lf-pkg', '#lf-cat', '#lf-region']) $(id).value = '';
    city.clear();
    fillProvinces();
    load();
  });
  await load();
}
