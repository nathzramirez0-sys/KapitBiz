// Payments: a chart of the year, and the log of one month with its total and CSV export.
import { sb, must, manilaToday, addMonths, addDays } from '../sb.js';
import { html, mount, peso, fmtDate, downloadCsv, toast, pageHead, emptyBox, icon } from '../ui.js';
import { byMonth, scaleTop } from '../year.js';

// A labelled value; on a phone, where each payment is a card, empty ones are left out
const cell = (label, value, cls = '') => html`<td class="${cls}${value ? '' : ' is-empty'}" data-l="${label}">${value || '—'}</td>`;
const METHOD = { gcash: 'GCash', maya: 'Maya', bank_transfer: 'Bank transfer', cash: 'Cash', other: 'Other' };

const monthName = (month, length = 'long') => new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-PH', { month: length, timeZone: 'UTC' });
const many = (n) => `${n} payment${n === 1 ? '' : 's'}`;
const short = (n) => (n >= 1000 ? `₱${Math.round(n / 100) / 10}k` : `₱${n}`);   // for the lines behind the bars

/** Date, amount and sample mark of every payment in a year. The database gives at most 1,000 rows at a time. */
async function yearRows(year) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const rows = await must(sb.from('payments').select('id, paid_on, amount_php, is_sample')
      .gte('paid_on', `${year}-01-01`).lte('paid_on', `${year}-12-31`).order('id').range(from, from + 999));
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}

/** The year as twelve bars. Each one opens its month; the months still to come are not links. */
function yearPanel(year, months, month, thisMonth, samples) {
  const top = scaleTop(Math.max(...months.map((m) => m.total)));
  // The same month in another year, but never one that is still to come
  const there = (y) => (`${y}-${month.slice(5)}` > thisMonth ? thisMonth : `${y}-${month.slice(5)}`);
  const step = (y, name, label) => html`<a class="btn btn-ghost btn-small year__step" href="#/payments?month=${there(y)}" aria-label="${label}">${icon(name)}</a>`;
  return html`<section class="panel year" aria-labelledby="year-title">
    <div class="panel__head"><h2 id="year-title">${year} by month</h2>
      <div class="year__nav">${step(year - 1, 'chevron-left', `Go to ${year - 1}`)}
        ${year < Number(thisMonth.slice(0, 4)) ? step(year + 1, 'chevron-right', `Go to ${year + 1}`) : ''}</div></div>
    ${months.some((m) => m.count) ? html`<div class="year__plot">
      <div class="year__lines" aria-hidden="true"><span>${short(top)}</span><span>${short(top / 2)}</span></div>
      <ul class="year__bars">${months.map((m) => {
        const name = `${monthName(m.month)}: ${peso(m.total)}, ${many(m.count)}`;
        const short3 = monthName(m.month, 'short').slice(0, 3);
        const inside = html`<span class="year__track"><span class="year__bar" data-share="${m.total / top}"></span></span>
          <span class="year__month" aria-hidden="true">${short3[0]}<span class="year__rest">${short3.slice(1)}</span></span>`;
        return html`<li>${m.month <= thisMonth || m.count
          ? html`<a href="#/payments?month=${m.month}" ${m.month === month ? html`aria-current="true"` : ''} aria-label="${name}">${inside}<span class="year__tip" aria-hidden="true"><strong>${peso(m.total)}</strong>${monthName(m.month)}, ${many(m.count)}</span></a>`
          : html`<span class="year__later">${inside}<span class="sr-only">${monthName(m.month)}: still to come</span></span>`}</li>`; })}</ul></div>
      <p class="muted small year__note">Press a month to see its payments.${samples ? ` ${many(samples)} here ${samples === 1 ? 'is' : 'are'} from sample listings.` : ''}</p>`
    : html`<p class="muted">No payments in ${year}.</p>`}
  </section>`;
}

export default async function payments(el, { query }) {
  const thisMonth = manilaToday().slice(0, 7);
  const asked = query.get('month') || '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonth;
  const year = Number(month.slice(0, 4));
  const start = `${month}-01`;
  const end = addDays(addMonths(start, 1), -1);
  const [rows, inYear] = await Promise.all([must(sb.from('payments')
    .select('id, business_id, business_name, amount_php, method, paid_on, reference, period_start, period_end, notes, is_sample, package:packages!package_id(name)')
    .gte('paid_on', start).lte('paid_on', end).order('paid_on', { ascending: false }).order('created_at', { ascending: false })),
  yearRows(year)]);
  const months = byMonth(year, inYear);
  const total = rows.reduce((s, r) => s + Number(r.amount_php), 0);

  mount(el, html`${pageHead('Payments', {
    lead: 'Record a payment with the Renew button on a listing.',
    actions: html`<form class="month" id="pm"><label class="sr-only" for="month">Month</label>
      <input class="input input--glass" type="month" id="month" value="${month}">
      <button class="btn btn-glass" type="button" id="csv" ${rows.length ? '' : 'disabled'}>${icon('download')}Download CSV</button></form>`,
    extra: html`<div class="kpis kpis--two">
      <div class="kpi"><span class="kpi__label"><span class="kpi__icon">${icon('calendar')}</span>All of ${year}</span><span class="kpi__value">${peso(months.reduce((s, m) => s + m.total, 0))}</span><span class="kpi__note">${many(inYear.length)}</span></div>
      <div class="kpi"><span class="kpi__label"><span class="kpi__icon">${icon('wallet')}</span>${monthName(month)}</span><span class="kpi__value">${peso(total)}</span><span class="kpi__note">${many(rows.length)}</span></div></div>`,
  })}
  <div class="sheet">
    ${yearPanel(year, months, month, thisMonth, inYear.filter((r) => r.is_sample).length)}
    <h2 class="sheet__title">${monthName(month)} ${year}</h2>
    ${rows.length ? html`<section class="panel panel--table"><table class="table stack">
      <thead><tr><th>Business</th><th>Date</th><th>Package</th><th>Amount</th><th>Method</th><th>Reference</th><th>Period</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr>
        <td class="c-name">${r.business_id ? html`<a href="#/listings/${r.business_id}">${r.business_name}</a>` : html`${r.business_name} <span class="muted">(deleted)</span>`}${r.is_sample ? html` <span class="tag">Sample</span>` : ''}</td>
        <td class="c-date">${fmtDate(r.paid_on)}</td>${cell('Package', r.package?.name)}
        <td class="c-status num"><strong>${peso(r.amount_php)}</strong></td><td data-l="Method">${METHOD[r.method] || r.method}</td>
        ${cell('Reference', r.reference)}${cell('Period', r.period_end && `${fmtDate(r.period_start)} – ${fmtDate(r.period_end)}`, 'small')}</tr>`)}
      </tbody></table></section>` : emptyBox('wallet', 'No payments in this month', 'Pick another month in the chart or at the top.')}
  </div>`);

  // Heights come from the numbers, so they are set here: the site's security rules allow no inline styles in HTML
  el.querySelectorAll('[data-share]').forEach((bar) => { bar.style.height = `${bar.dataset.share * 100}%`; });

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
