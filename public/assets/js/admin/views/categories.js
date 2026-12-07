// Edit categories: name, web address (slug), icon, order, active.
import { sb, must, slugify } from '../sb.js';
import { html, mount, toast, confirmDialog } from '../ui.js';

export default async function categories(el) {
  const rows = await must(sb.from('categories').select('*').order('sort_order').order('name'));
  const row = (c) => html`<form class="cat-row panel" data-id="${c?.id || ''}">
    <div class="field"><label class="field-label">Name<input class="input" name="name" required maxlength="60" value="${c?.name || ''}"></label></div>
    <div class="field"><label class="field-label">Web address<input class="input" name="slug" maxlength="60" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${c?.slug || ''}"></label></div>
    <div class="field field-small"><label class="field-label">Icon<input class="input" name="icon" maxlength="8" value="${c?.icon || ''}"></label></div>
    <div class="field field-small"><label class="field-label">Order<input class="input" name="sort_order" type="number" value="${c?.sort_order ?? 500}"></label></div>
    <label class="check"><input type="checkbox" name="is_active" ${!c || c.is_active ? 'checked' : ''}> Active</label>
    <div class="row-actions"><button class="btn btn-primary btn-small" type="submit">${c ? 'Save' : 'Add category'}</button>
      ${c ? html`<button class="btn btn-danger btn-small" type="button" data-del>Delete</button>` : ''}</div>
  </form>`;

  mount(el, html`<h1>Categories</h1>
    <p class="muted">Lower "Order" numbers appear first. Deactivate a category instead of deleting it if listings use it.
      Changing a web address changes public links, so avoid it after launch.</p>
    <h2>Add a category</h2>${row(null)}
    <h2>Existing</h2>${rows.map(row)}`);

  el.querySelectorAll('form.cat-row').forEach((form) => {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const record = { name: data.name.trim(), slug: slugify(data.slug || data.name), icon: data.icon.trim() || null,
        sort_order: Number(data.sort_order) || 0, is_active: form.elements.is_active.checked };
      try {
        if (form.dataset.id) await must(sb.from('categories').update(record).eq('id', form.dataset.id));
        else await must(sb.from('categories').insert(record));
        sessionStorage.removeItem('kb:categories');
        toast('Saved.');
        categories(el);
      } catch (err) { toast(err.message, 'error'); }
    });
    form.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete this category?', body: 'Only possible if no listing uses it.', confirmLabel: 'Delete', danger: true }) !== 'confirm') return;
      try { await must(sb.from('categories').delete().eq('id', form.dataset.id)); toast('Deleted.'); categories(el); }
      catch (err) { toast(err.message, 'error'); }
    });
  });
}
