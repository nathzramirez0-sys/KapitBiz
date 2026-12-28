// Settings: delete sample data, change password, two-step login.
import { sb, must, removePhotoFiles } from '../sb.js';
import { html, mount, toast, confirmDialog, pageHead } from '../ui.js';
import { config } from '../../config.js';
import { twoStepPanel } from '../twostep.js';

export default async function settings(el, { user }) {
  const { count: samples } = await sb.from('businesses').select('id', { count: 'exact', head: true }).eq('is_sample', true);

  mount(el, html`${pageHead('Settings')}<div class="sheet"><div class="form-page">
    <section class="panel">
      <h2>Sample data</h2>
      <p>${samples ? `There are ${samples} sample listings (marked "Sample").` : 'No sample listings left.'}
        Delete them before you launch so customers only see real businesses.</p>
      <button class="btn btn-danger" type="button" id="del-samples" ${samples ? '' : 'disabled'}>Delete all sample data</button>
    </section>
    <section class="panel">
      <h2>Your account</h2>
      <p class="muted">Signed in as ${user.email}.</p>
      <form id="pw" class="inline-form">
        <div class="field"><label class="field-label" for="new-pw">New password (at least 10 characters)</label>
          <input id="new-pw" class="input" type="password" minlength="10" autocomplete="new-password" required></div>
        <button class="btn btn-primary" type="submit">Change password</button>
      </form>
    </section>
    <section class="panel" id="two-step"><h2>Two-step login</h2><p class="muted">Loading…</p></section>
    <section class="panel">
      <h2>Site settings</h2>
      <p>Brand name, contact details, colors and the Supabase address live in <code>public/assets/js/config.js</code>.
        Website text lives in <code>public/assets/js/i18n/en.js</code> (English) and <code>fil.js</code> (Filipino). Edit them in GitHub and the site updates after deploy.</p>
      <p class="muted small">Supabase project: ${config.supabase.url}</p>
    </section></div></div>`);

  twoStepPanel(el.querySelector('#two-step'));

  el.querySelector('#del-samples').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete all sample data?',
      body: html`<p>This permanently deletes the ${samples} sample listings, their photos, private details and sample payments. Real listings are not touched.</p>`,
      confirmLabel: 'Delete sample data', danger: true, requireText: 'DELETE',
    });
    if (ok !== 'confirm') return;
    try {
      const ids = (await must(sb.from('businesses').select('id').eq('is_sample', true))).map((b) => b.id);
      if (ids.length) {
        const photos = await must(sb.from('business_photos').select('storage_path,thumb_path').in('business_id', ids));
        await removePhotoFiles(photos.flatMap((p) => [p.storage_path, p.thumb_path]));
      }
      const n = await must(sb.rpc('admin_delete_sample_data'));
      window.dispatchEvent(new Event('kb:changed'));
      toast(`Deleted ${n} sample listings.`);
      settings(el, { user });
    } catch (err) { toast(err.message, 'error'); }
  });

  el.querySelector('#pw').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: el.querySelector('#new-pw').value });
    if (error) toast(error.message, 'error'); else { toast('Password changed.'); e.target.reset(); }
  });
}
