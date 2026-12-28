// Edit packages: name, price, photo limit, features. Prices show on the public Packages page.
import { sb, must, mustChange } from '../sb.js';
import { html, mount, toast, confirmDialog, peso, pageHead, editRow, wireAdd, icon } from '../ui.js';
import { watchForm, forgetUnsaved, okToRedraw } from '../unsaved.js';

export default async function packages(el) {
  const rows = await must(sb.from('packages').select('*').order('sort_order'));
  const form = (p) => html`<form class="pkg-form" data-id="${p?.id || ''}">
    <div class="form-grid">
      <div class="field"><label class="field-label">Name<input class="input" name="name" required value="${p?.name || ''}"></label></div>
      <div class="field"><label class="field-label">Code (internal)<input class="input" name="code" required pattern="[a-z0-9_\\-]+" value="${p?.code || ''}"></label></div>
      <div class="field"><label class="field-label">Price (₱)<input class="input" name="price_php" type="number" min="0" step="0.01" required value="${p?.price_php ?? 0}"></label></div>
      <div class="field"><label class="field-label">Price label<input class="input" name="period_label" value="${p?.period_label || 'per year'}"></label></div>
      <div class="field"><label class="field-label">Length (months)<input class="input" name="duration_months" type="number" min="1" max="60" value="${p?.duration_months ?? 12}"></label></div>
      <div class="field"><label class="field-label">Photo limit<input class="input" name="photo_limit" type="number" min="0" max="30" value="${p?.photo_limit ?? 1}"></label></div>
      <div class="field span-2"><label class="field-label">Short description<input class="input" name="description" value="${p?.description || ''}"></label></div>
      <div class="field span-2"><label class="field-label">Features (one per line; the photo limit is added automatically)<textarea class="input" name="features" rows="4">${(p?.features || []).join('\n')}</textarea></label></div>
      <div class="field"><label class="field-label">Order<input class="input" name="sort_order" type="number" value="${p?.sort_order ?? 100}"></label></div>
      <div class="field checks">
        <label class="check"><input type="checkbox" name="allows_featured" ${p?.allows_featured ? 'checked' : ''}> Includes featured placement</label>
        <label class="check"><input type="checkbox" name="is_highlighted" ${p?.is_highlighted ? 'checked' : ''}> Highlight as "Most popular"</label>
        <label class="check"><input type="checkbox" name="is_active" ${!p || p.is_active ? 'checked' : ''}> Shown on the site</label>
      </div>
    </div>
    <div class="form-buttons"><button class="btn btn-primary btn-small" type="submit">${p ? 'Save' : 'Add package'}</button>
      ${p ? html`<button class="btn btn-danger btn-small" type="button" data-del>Delete</button>` : ''}</div>
  </form>`;

  mount(el, html`${pageHead('Packages', {
    lead: 'These prices appear on the public Packages page.',
    actions: html`<button class="btn btn-accent" type="button" id="add" aria-expanded="false" aria-controls="add-box">${icon('plus')}Add a package</button>`,
  })}
  <div class="sheet">
    <section class="panel" id="add-box" hidden><h2>New package</h2>${form(null)}</section>
    <section class="panel panel--rows">${rows.map((p) => editRow({
      id: p.id, tile: icon(p.allows_featured ? 'star' : 'package'), title: html`${p.name} · ${peso(p.price_php)} ${p.period_label}`,
      note: `${p.photo_limit} photos, ${p.duration_months} months${p.allows_featured ? ', featured placement' : ''}`,
      tags: html`${p.is_highlighted ? html`<span class="tag">Most popular</span>` : ''}${p.is_active ? '' : html`<span class="pill pill-hidden">Not on the site</span>`}`,
      body: form(p),
    }))}</section>
    <p class="muted small">Changing a price does not change what existing customers already paid.</p>
  </div>`);
  wireAdd(el);
  const again = async (id) => { await packages(el); el.querySelector(`#row-${id} summary`)?.focus(); };

  el.querySelectorAll('form.pkg-form').forEach((f) => {
    watchForm(f);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!(await okToRedraw(f))) return;
      const d = Object.fromEntries(new FormData(f));
      const record = {
        name: d.name.trim(), code: d.code.trim(), price_php: Number(d.price_php), period_label: d.period_label.trim() || 'per year',
        duration_months: Number(d.duration_months) || 12, photo_limit: Number(d.photo_limit) || 0,
        description: d.description.trim() || null, features: d.features.split('\n').map((s) => s.trim()).filter(Boolean),
        sort_order: Number(d.sort_order) || 0, allows_featured: f.elements.allows_featured.checked,
        is_highlighted: f.elements.is_highlighted.checked, is_active: f.elements.is_active.checked,
      };
      try {
        if (f.dataset.id) await mustChange(sb.from('packages').update(record).eq('id', f.dataset.id));
        else await must(sb.from('packages').insert(record));
        sessionStorage.removeItem('kb:packages');
        forgetUnsaved();
        toast('Saved.');
        await again(f.dataset.id);
      } catch (err) { toast(err.message, 'error'); }
    });
    f.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete this package?', body: 'Only possible if no listing uses it. Untick "Shown on the site" to retire it instead.', confirmLabel: 'Delete', danger: true }) !== 'confirm') return;
      if (!(await okToRedraw(f))) return;
      try { await mustChange(sb.from('packages').delete().eq('id', f.dataset.id)); forgetUnsaved(); toast('Deleted.'); packages(el); }
      catch (err) { toast(err.message, 'error'); }
    });
  });
}
