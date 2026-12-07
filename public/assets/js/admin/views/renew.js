// "Renew / record payment" dialog: extends the expiry date and logs the payment in one step.
import { sb, must, manilaToday, addMonths } from '../sb.js';
import { html, openDialog, toast, peso, fmtDate } from '../ui.js';

const METHODS = [['gcash', 'GCash'], ['maya', 'Maya'], ['bank_transfer', 'Bank transfer'], ['cash', 'Cash'], ['other', 'Other']];

/** b needs: id, name, expires_at, package_id. Resolves true when saved. */
export async function openRenew(b) {
  const pkgs = await must(sb.from('packages').select('id,name,price_php,duration_months').order('sort_order'));
  const today = manilaToday();
  const base = b.expires_at && b.expires_at > today ? b.expires_at : today;
  const { dialog, close, done } = openDialog(html`
    <form class="dialog-body" id="renew-form">
      <h2>Renew / record payment</h2>
      <p><strong>${b.name}</strong><br><span class="muted">Current expiry: ${fmtDate(b.expires_at)}</span></p>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="r-pkg">Package</label>
          <select id="r-pkg" class="input">${pkgs.map((p) => html`<option value="${p.id}" ${p.id === b.package_id ? 'selected' : ''}>${p.name} — ${peso(p.price_php)} / ${p.duration_months} mo</option>`)}</select></div>
        <div class="field"><label class="field-label" for="r-period">Extend by</label>
          <select id="r-period" class="input">
            <option value="12">12 months</option><option value="6">6 months</option><option value="3">3 months</option>
            <option value="1">1 month</option><option value="0">Keep current expiry (payment only)</option><option value="custom">Pick a date…</option>
          </select></div>
        <div class="field"><label class="field-label" for="r-exp">New expiry date</label>
          <input id="r-exp" class="input" type="date" min="${today}" required>
          <span class="field-hint">Counted from the current expiry date, or today if it already passed.</span></div>
        <div class="field"><label class="field-label" for="r-amt">Amount paid (₱)</label>
          <input id="r-amt" class="input" type="number" min="0" step="0.01" inputmode="decimal" required></div>
        <div class="field"><label class="field-label" for="r-method">Payment method</label>
          <select id="r-method" class="input">${METHODS.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select></div>
        <div class="field"><label class="field-label" for="r-date">Date paid</label>
          <input id="r-date" class="input" type="date" value="${today}" max="${today}" required></div>
        <div class="field"><label class="field-label" for="r-ref">Reference no. (optional)</label>
          <input id="r-ref" class="input" maxlength="120" placeholder="e.g. GCash ref 1234 567 890"></div>
        <div class="field"><label class="field-label" for="r-notes">Notes (optional)</label>
          <input id="r-notes" class="input" maxlength="1000"></div>
      </div>
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" data-close>Cancel</button>
        <button type="submit" class="btn btn-primary">Save renewal</button>
      </div>
    </form>`, { wide: true });

  const $ = (s) => dialog.querySelector(s);
  const pkgOf = () => pkgs.find((p) => String(p.id) === $('#r-pkg').value);
  const recompute = () => {
    const period = $('#r-period').value;
    const exp = $('#r-exp');
    exp.readOnly = period !== 'custom';
    if (period === '0') exp.value = b.expires_at && b.expires_at >= today ? b.expires_at : today;
    else if (period !== 'custom') exp.value = addMonths(base, Number(period));
    const p = pkgOf();
    if (p && period !== 'custom') {
      const months = Number(period);
      $('#r-amt').value = months === 0 ? '0' : String(Math.round((Number(p.price_php) * months / (p.duration_months || 12)) * 100) / 100);
    }
  };
  $('#r-period').addEventListener('change', recompute);
  $('#r-pkg').addEventListener('change', recompute);
  recompute();

  $('#renew-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      await must(sb.rpc('admin_renew_listing', {
        p_business_id: b.id, p_new_expires_at: $('#r-exp').value, p_amount: Number($('#r-amt').value || 0),
        p_method: $('#r-method').value, p_paid_on: $('#r-date').value, p_reference: $('#r-ref').value,
        p_package_id: Number($('#r-pkg').value), p_notes: $('#r-notes').value,
      }));
      toast(`Renewed until ${fmtDate($('#r-exp').value)} and payment logged.`);
      close(true);
    } catch (err) {
      btn.disabled = false;
      toast(err.message, 'error');
    }
  });
  return done;
}
