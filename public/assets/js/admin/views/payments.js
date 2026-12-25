// Payments log by month, with total and CSV export.
import { sb, must, manilaToday, addMonths, addDays } from '../sb.js';
import { html, mount, peso, fmtDate, downloadCsv, toast, pageHead, emptyBox, icon } from '../ui.js';

// A labelled value; on a phone, where each payment is a card, empty ones are left out
const cell = (label, value, cls = '') => html`<td class="${cls}${value ? '' : ' is-empty'}" data-l="${label}">${value || '—'}</td>`;
const METHOD = { gcash: 'GCash', maya: 'Maya', bank_transfer: 'Bank transfer', cash: 'Cash', other: 'Other' };

export default async function payments(el, { query }) {
  const month = query.get('month') || manilaToday().slice(0, 7);
  const start = `${month}-01`;
  const end = addDays(addMonths(start, 1), -1);
  const rows = await must(sb.from('payments')
    .select('id, business_id, business_name, amount_php, method, paid_on, reference, period_start, period_end, notes, is_sample, package:packages!package_id(name)')
    .gte('paid_on', start).lte('paid_on', end).order('paid_on', { ascending: false }).order('created_at', { ascending: false }));
  const total = rows.reduce((s, r) => s + Number(r.amount_php), 0);

  mount(el, html`${pageHead('Payments', {
    lead: 'Record a payment with the Renew button on a listing.',
    actions: html`<form class="month" id="pm"><label class="sr-only" for="month">Month</label>
      <input class="input input--glass" type="month" id="month" value="${month}">
      <button class="btn btn-glass" type="button" id="csv" ${rows.length ? '' : 'disabled'}>${icon('download')}Download CSV</button></form>`,
    extra: html`<div class="kpis kpis--two">
      <div class="kpi"><span class="kpi__label"><span class="kpi__icon">${icon('wallet')}</span>Total this month</span><span class="kpi__value">${peso(total)}</span></div>
      <div class="kpi"><span class="kpi__label"><span class="kpi__icon">${icon('check')}</span>Payments</span><span class="kpi__value">${rows.length}</span></div></div>`,
  })}
  <div class="sheet">
    ${rows.length ? html`<section class="panel panel--table"><table class="table stack">
      <thead><tr><th>Business</th><th>Date</th><th>Package</th><th>Amount</th><th>Method</th><th>Reference</th><th>Period</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr>
        <td class="c-name">${r.business_id ? html`<a href="#/listings/${r.business_id}">${r.business_name}</a>` : html`${r.business_name} <span class="muted">(deleted)</span>`}${r.is_sample ? html` <span class="tag">Sample</span>` : ''}</td>
        <td class="c-date">${fmtDate(r.paid_on)}</td>${cell('Package', r.package?.name)}
        <td class="c-status num"><strong>${peso(r.amount_php)}</strong></td><td data-l="Method">${METHOD[r.method] || r.method}</td>
        ${cell('Reference', r.reference)}${cell('Period', r.period_end && `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}`, 'small')}</tr>`)}
      </tbody></table></section>` : emptyBox('wallet', 'No payments in this month', 'Pick another month at the top.')}
  </div>`);

  el.querySelector('#month').addEventListener('change', (e) => { if (e.target.value) location.hash = `#/payments?month=${e.target.value}`; });
  el.querySelector('#pm').addEventListener('submit', (e) => e.preventDefault());
  el.querySelector('#csv').addEventListener('click', () => {
    downloadCsv(`kapitbiz-payments-${month}.csv`, [
      ['paid_on', 'business', 'package', 'amount_php', 'method', 'reference', 'period_start', 'period_end', 'notes'],
      ...rows.map((r) => [r.paid_on, r.business_name, r.package?.name, r.amount_php, r.method, r.reference, r.period_start, r.period_end, r.notes]),
    ]);
    toast('CSV downloaded.');
  });
}
