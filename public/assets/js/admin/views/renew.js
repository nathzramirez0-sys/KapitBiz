// "Renew / record payment" dialog: extends the expiry date and logs the payment in one step.
import { sb, must, manilaToday, addMonths } from '../sb.js';
import { countFrom, periodStart } from '../period.js';
import { packageGap } from '../featured.js';
import { html, openDialog, confirmDialog, toast, peso, fmtDate } from '../ui.js';

const METHODS = [['gcash', 'GCash'], ['maya', 'Maya'], ['bank_transfer', 'Bank transfer'], ['cash', 'Cash'], ['other', 'Other']];

/**
 * Renewing a Draft also publishes it (admin_renew_listing makes it Active), so a Draft needs the
 * owner's saved consent first, as in the edit form. Reads the saved values, not what is on screen.
 * Returns 'ok' (not a Draft), 'publish' (a Draft with consent) or 'consent' (a Draft without it).
 */
async function draftCheck(id, status) {
  if (status !== 'draft') return 'ok';
  const priv = await must(sb.from('business_private').select('consent_to_publish').eq('business_id', id).maybeSingle());
  return priv?.consent_to_publish === true ? 'publish' : 'consent';
}

async function askForConsent(b) {
  const here = location.hash.split('?')[0] === `#/listings/${b.id}`;
  const choice = await confirmDialog({
    title: "Get the owner's consent first",
    body: html`<p><strong>${b.name}</strong> is still a Draft. Renewing it would show it to visitors, and the owner's consent is not saved yet.</p>
      <p>Once the owner agrees, tick <strong>"The owner agreed…"</strong> on the listing and save it. Then renew. If they paid earlier, you can still enter the real payment date.</p>`,
    confirmLabel: here ? 'Show the consent box' : 'Open the listing',
  });
  if (choice !== 'confirm') return;
  if (!here) { location.hash = `#/listings/${b.id}`; return; }
  const box = document.getElementById('consent');
  if (box) box.closest('details').open = true;   // it is in the Owner and consent part, which may be closed
  box?.scrollIntoView({ block: 'center' });
  box?.focus({ preventScroll: true });
}

/** b needs: id, name, package_id. Resolves true when saved. */
export async function openRenew(b) {
  let check; let pkgs; let saved; let first;
  try {
    saved = await must(sb.from('businesses').select('status, starts_at, expires_at, is_featured').eq('id', b.id).single());
    check = await draftCheck(b.id, saved.status);
    if (check === 'consent') { await askForConsent(b); return null; }
    first = !(await must(sb.from('payments').select('id').eq('business_id', b.id).limit(1))).length;
    pkgs = await must(sb.from('packages').select('id,name,price_php,duration_months,allows_featured').order('sort_order'));
  } catch (err) { toast(err.message, 'error'); return null; }
  const today = manilaToday();
  const dates = { first, today, startsAt: saved.starts_at, expiresAt: saved.expires_at };
  const base = countFrom(dates);
  const { dialog, close, done } = openDialog(html`
    <form class="dialog-body" id="renew-form">
      <h2>Renew / record payment</h2>
      <p><strong>${b.name}</strong><br><span class="muted">Current expiry: ${fmtDate(saved.expires_at)}</span></p>
      ${check === 'publish' ? html`<p class="notice">This listing is a Draft. Saving makes it Active, so visitors can see it.</p>` : ''}
      <p class="notice" id="r-feat" role="status" hidden></p>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="r-pkg">Package</label>
          <select id="r-pkg" class="input">${pkgs.map((p) => html`<option value="${p.id}" ${p.id === b.package_id ? 'selected' : ''}>${p.name} — ${peso(p.price_php)} / ${p.duration_months} mo</option>`)}</select></div>
        <div class="field"><label class="field-label" for="r-period">${first ? 'Paid for' : 'Extend by'}</label>
          <select id="r-period" class="input">
            <option value="12">12 months</option><option value="6">6 months</option><option value="3">3 months</option>
            <option value="1">1 month</option><option value="0">Keep current expiry (payment only)</option><option value="custom">Pick a date…</option>
          </select></div>
        <div class="field"><label class="field-label" for="r-exp">New expiry date</label>
          <input id="r-exp" class="input" type="date" min="${today}" required>
          <span class="field-hint">${first ? `First payment: counted from ${base === today ? 'today' : `the start date, ${fmtDate(base)}`}.`
    : 'Counted from the current expiry date, or today if it already passed.'}</span></div>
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
        <button type="submit" class="btn btn-primary">${first ? 'Save payment' : 'Save renewal'}</button>
      </div>
    </form>`, { wide: true });

  const $ = (s) => dialog.querySelector(s);
  const pkgOf = () => pkgs.find((p) => String(p.id) === $('#r-pkg').value);
  const gap = () => packageGap({ pkg: pkgOf(), featured: saved.is_featured });
  const showGap = () => {
    const note = $('#r-feat');
    note.textContent = {
      missing: 'Featured is not turned on for this listing yet, so it gets no boost. After saving, open the listing, tick "Featured" and choose where.',
      extra: `This listing is Featured, but the ${pkgOf()?.name} package does not include a boost. To stop it, untick "Featured" on the listing.`,
    }[gap()] || '';
    note.hidden = !note.textContent;
  };
  const recompute = () => {
    const period = $('#r-period').value;
    const exp = $('#r-exp');
    exp.readOnly = period !== 'custom';
    if (period === '0') exp.value = saved.expires_at && saved.expires_at >= today ? saved.expires_at : today;
    else if (period !== 'custom') exp.value = addMonths(base, Number(period));
    const p = pkgOf();
    if (p && period !== 'custom') {
      const months = Number(period);
      $('#r-amt').value = months === 0 ? '0' : String(Math.round((Number(p.price_php) * months / (p.duration_months || 12)) * 100) / 100);
    }
  };
  $('#r-period').addEventListener('change', recompute);
  $('#r-pkg').addEventListener('change', () => { recompute(); showGap(); });
  recompute();
  showGap();

  $('#renew-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const paymentId = await must(sb.rpc('admin_renew_listing', {
        p_business_id: b.id, p_new_expires_at: $('#r-exp').value, p_amount: Number($('#r-amt').value || 0),
        p_method: $('#r-method').value, p_paid_on: $('#r-date').value, p_reference: $('#r-ref').value,
        p_package_id: Number($('#r-pkg').value), p_notes: $('#r-notes').value,
      }));
      // The renewal is saved. The database counts the period from the old expiry date, which is wrong for
      // a first payment and for "payment only". If this fails, say so but never offer to save again.
      const start = periodStart({ ...dates, newExpiry: $('#r-exp').value });
      const { error } = start ? await sb.from('payments').update({ period_start: start }).eq('id', paymentId) : {};
      if (error) console.error(error);
      toast(`${first ? 'Paid' : 'Renewed'} until ${fmtDate($('#r-exp').value)} and payment logged.${error ? ' The period shown in Payments may be wrong.' : ''}${gap() === 'missing' ? ' Now tick "Featured" on the listing and choose where.' : ''}`);
      close(true);
      window.dispatchEvent(new Event('kb:changed'));   // the number next to Expiring (main.js)
    } catch (err) {
      btn.disabled = false;
      toast(err.message, 'error');
    }
  });
  return done;
}
