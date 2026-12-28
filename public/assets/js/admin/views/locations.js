// Manage locations: search, activate/deactivate, re-import the PSGC CSV.
import { sb, must, mustCount, mustChange } from '../sb.js';
import { html, mount, toast, confirmDialog, errorBox, pageHead, emptyBox, icon } from '../ui.js';
import { csvToObjects, LOCATION_COLUMNS } from '../csv.js';

const PAGE = 50;

export default async function locations(el) {
  const [regions, provinces] = await Promise.all([
    must(sb.from('regions').select('id,name').order('sort_order')),
    must(sb.from('provinces').select('id,name,region_id').order('name')),
  ]);
  const f = { q: '', region: '', province: '', active: '', page: 0 };

  mount(el, html`
    ${pageHead('Locations', { lead: 'Every city and municipality in the Philippines. Untick one and it cannot be chosen anywhere.' })}
    <div class="sheet"><form class="panel filters__grid filters__grid--places" id="lf">
      <div class="field"><label class="field-label" for="q">Search</label><div class="search">${icon('search')}<input class="input" id="q" type="search" placeholder="Town name"></div></div>
      <div class="field"><label class="field-label" for="region">Region</label><select class="input" id="region">
        <option value="">All</option>${regions.map((r) => html`<option value="${r.id}">${r.name}</option>`)}</select></div>
      <div class="field"><label class="field-label" for="province">Province</label><select class="input" id="province"></select></div>
      <div class="field"><label class="field-label" for="active">Status</label><select class="input" id="active">
        <option value="">All</option><option value="true">Active</option><option value="false">Deactivated</option></select></div>
    </form>
    <div id="list"></div>
    <section class="panel panel--rows"><details class="edit-row"><summary><span class="tile" aria-hidden="true">${icon('map')}</span>
        <span class="edit-row__text"><strong>Re-import from CSV</strong><span class="muted small">Only when the government list of places (PSGC) changes</span></span>${icon('chevron-down')}</summary>
      <div class="edit-row__body"><p class="small">Use the file made by <code>node scripts/psgc/import-psgc.mjs</code> (<code>data/psgc/locations.csv</code>). Existing places are updated by PSGC code; nothing is deleted; deactivated places stay deactivated.</p>
      <label class="field-label" for="csv">Locations file (CSV)</label>
      <input type="file" id="csv" accept=".csv,text/csv" class="input">
      <div id="import-result" aria-live="polite"></div></div>
    </details></section></div>`);

  const $ = (s) => el.querySelector(s);
  const fillProvinces = () => {
    const list = f.region ? provinces.filter((p) => String(p.region_id) === f.region) : provinces;
    mount($('#province'), html`<option value="">All</option>${list.map((p) => html`<option value="${p.id}">${p.name}</option>`)}`);
  };
  fillProvinces();

  async function load() {
    let q = sb.from('locations').select('id, name, type, psgc_code, is_active, area_slug, slug, province:provinces!province_id(name), region:regions!region_id(name)', { count: 'exact' });
    if (f.q) q = q.ilike('name', `%${f.q.replace(/[%_]/g, '')}%`);
    if (f.region) q = q.eq('region_id', f.region);
    if (f.province) q = q.eq('province_id', f.province);
    if (f.active) q = q.eq('is_active', f.active === 'true');
    q = q.order('name').range(f.page * PAGE, f.page * PAGE + PAGE - 1);
    try {
      const { data, count } = await mustCount(q);
      const pages = Math.max(1, Math.ceil(count / PAGE));
      mount($('#list'), html`<p class="muted result-count" role="status">${count} places</p>
        ${data.length ? html`<section class="panel panel--table"><table class="table stack stack--place"><thead><tr><th>Name</th><th>Type</th><th>Province / region</th><th>PSGC code</th><th>Active</th></tr></thead>
        <tbody>${data.map((l) => html`<tr>
          <td class="c-name"><strong>${l.name}</strong><div class="muted small">/${l.area_slug}/${l.slug}</div></td>
          <td>${l.type === 'city' ? 'City' : 'Municipality'}</td>
          <td>${l.province?.name || html`<span class="muted">(no province)</span>`}<div class="muted small">${l.region?.name}</div></td>
          <td class="small" data-l="PSGC code">${l.psgc_code}</td>
          <td class="c-status"><label class="check"><input type="checkbox" data-id="${l.id}" ${l.is_active ? 'checked' : ''}> <span><span class="on-card">Active</span><span class="sr-only"> ${l.name}</span></span></label></td>
        </tr>`)}</tbody></table></section>` : emptyBox('search-x', 'No places found', 'Try another name or province.')}
        ${pages > 1 ? html`<div class="pager"><button class="btn btn-ghost btn-small" id="prev" type="button" ${f.page === 0 ? 'disabled' : ''}>${icon('chevron-left')}Previous</button>
          <span class="muted">Page ${f.page + 1} of ${pages}</span>
          <button class="btn btn-ghost btn-small" id="next" type="button" ${f.page + 1 >= pages ? 'disabled' : ''}>Next${icon('chevron-right')}</button></div>` : ''}`);
      $('#prev')?.addEventListener('click', () => { f.page -= 1; load(); });
      $('#next')?.addEventListener('click', () => { f.page += 1; load(); });
      $('#list').querySelectorAll('[data-id]').forEach((cb) => cb.addEventListener('change', async () => {
        try { await mustChange(sb.from('locations').update({ is_active: cb.checked }).eq('id', cb.dataset.id)); toast(cb.checked ? 'Activated.' : 'Deactivated.'); }
        catch (err) { cb.checked = !cb.checked; toast(err.message, 'error'); }
      }));
    } catch (err) { mount($('#list'), errorBox(err)); }
  }

  let timer;
  $('#q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value.trim(); f.page = 0; load(); }, 300); });
  $('#region').addEventListener('change', (e) => { f.region = e.target.value; f.province = ''; fillProvinces(); f.page = 0; load(); });
  $('#province').addEventListener('change', (e) => { f.province = e.target.value; f.page = 0; load(); });
  $('#active').addEventListener('change', (e) => { f.active = e.target.value; f.page = 0; load(); });
  $('#lf').addEventListener('submit', (e) => e.preventDefault());

  $('#csv').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    const out = $('#import-result');
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('That file is too large for a locations CSV.', 'error'); return; }
    const rows = csvToObjects(await file.text());
    const missing = LOCATION_COLUMNS.filter((c) => !(rows[0] && c in rows[0]));
    if (!rows.length || missing.length) {
      mount(out, html`<p class="notice notice-error">This is not the KapitBiz locations CSV. Missing columns: ${missing.join(', ') || 'all'}.</p>`);
      return;
    }
    if (await confirmDialog({ title: `Import ${rows.length} places?`, body: 'Existing places are updated by PSGC code. Nothing is deleted.', confirmLabel: 'Import' }) !== 'confirm') return;
    mount(out, html`<p class="muted">Importing…</p>`);
    try {
      const res = await must(sb.rpc('import_locations', { p_rows: rows }));
      mount(out, html`<p class="notice">Done: ${res.regions} regions, ${res.provinces} provinces, ${res.locations} cities/municipalities.
        ${res.in_database_but_not_in_file ? html`<br>${res.in_database_but_not_in_file} place(s) in the database are not in this file (left unchanged; deactivate them if they no longer exist).` : ''}</p>`);
      load();
    } catch (err) { mount(out, errorBox(err)); }
  });

  await load();
}
