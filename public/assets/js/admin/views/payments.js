// Payments log by month, with total and CSV export.
import { sb, must, manilaToday, addMonths, addDays } from '../sb.js';
import { html, mount, peso, fmtDate, downloadCsv, toast } from '../ui.js';

const METHOD = { gcash: 'GCash', maya: 'Maya', bank_transfer: 'Bank transfer', cash: 'Cash', other: 'Other' };

export default async function payments(el, { query }) {
  const month = query.get('month') || manilaToday().slice(0, 7);
  const start = `${month}-01`;
  const end = addDays(addMonths(start, 1), -1);
  const rows = await must(sb.from('payments')
    .select('id, business_id, business_name, amount_php, method, paid_on, reference, period_start, period_end, notes, is_sample, package:packages!package_id(name)')
    .gte('paid_on', start).lte('paid_on', end).order('paid_on', { ascending: false }).order('created_at', { ascending: false }));
  const total = rows.reduce((s, r) => s + Number(r.amount_php), 0);

  mount(el, html`
    <h1>Payments</h1>
    <form class="inline-form" id="pm">
      <label class="field-label" for="month">Month</label>
      <input class="input" type="month" id="month" value="${month}">
      <button class="btn btn-ghost btn-small" type="button" id="csv" ${rows.length ? '' : 'disabled'}>Download CSV</button>
    </form>
    <p class="stat-inline">Total: <strong>${peso(total)}</strong> from ${rows.length} payment${rows.length === 1 ? '' : 's'}</p>
    <p class="muted small">Payments are recorded with the <strong>Renew / payment</strong> button on a listing.</p>
    ${rows.length ? html`<div class="table-wrap"><table class="table">
      <thead><tr><th>Date</th><th>Business</th><th>Package</th><th>Amount</th><th>Method</th><th>Reference</th><th>Period</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr>
        <td>${fmtDate(r.paid_on)}</td>
        <td>${r.business_id ? html`<a href="#/listings/${r.business_id}">${r.business_name}</a>` : html`${r.business_name} <span class="muted">(deleted)</span>`}${r.is_sample ? ' (sample)' : ''}</td>
        <td>${r.package?.name || '—'}</td><td>${peso(r.amount_php)}</td><td>${METHOD[r.method] || r.method}</td>
        <td>${r.reference || '—'}</td><td class="small">${r.period_end ? `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}` : '—'}</td></tr>`)}
      </tbody></table></div>` : html`<p class="empty-state">No payments in this month.</p>`}`);

  el.querySelector('#month').addEventListener('change', (e) => { location.hash = `#/payments?month=${e.target.value}`; });
  el.querySelector('#csv').addEventListener('click', () => {
    downloadCsv(`kapitbiz-payments-${month}.csv`, [
      ['paid_on', 'business', 'package', 'amount_php', 'method', 'reference', 'period_start', 'period_end', 'notes'],
      ...rows.map((r) => [r.paid_on, r.business_name, r.package?.name, r.amount_php, r.method, r.reference, r.period_start, r.period_end, r.notes]),
    ]);
    toast('CSV downloaded.');
  });
}
