import { sb, must, listingState, manilaToday } from '../sb.js';
import { html, mount, peso, statePill, fmtDate } from '../ui.js';

export default async function dashboard(el) {
  const [stats, recent] = await Promise.all([
    must(sb.rpc('admin_stats')),
    must(sb.from('businesses')
      .select('id, name, status, starts_at, expires_at, created_at, is_sample, location:locations!location_id(name), category:categories!category_id(name)')
      .order('created_at', { ascending: false }).limit(8)),
  ]);
  const today = manilaToday();
  const card = (label, value, href, tone = '') => html`<a class="stat ${tone}" href="${href}">
    <span class="stat-value">${value}</span><span class="stat-label">${label}</span></a>`;

  mount(el, html`
    <h1>Dashboard</h1>
    ${stats.samples > 0 ? html`<p class="notice">You still have ${stats.samples} SAMPLE listings. Remove them before launch in <a href="#/settings">Settings</a>.</p>` : ''}
    <div class="stat-grid">
      ${card('Live listings', stats.live, '#/listings?state=live', 'stat-good')}
      ${card('Expiring in 7 days', stats.expiring_7, '#/expiring', stats.expiring_7 ? 'stat-warn' : '')}
      ${card('Expiring in 30 days', stats.expiring_30, '#/expiring', '')}
      ${card('Expired', stats.expired, '#/listings?state=expired', stats.expired ? 'stat-bad' : '')}
      ${card('Drafts', stats.drafts, '#/listings?state=draft')}
      ${card('Hidden', stats.hidden, '#/listings?state=hidden')}
      ${card(`Income this month (${stats.payments_month} payments)`, peso(stats.income_month), '#/payments', 'stat-money')}
    </div>
    <section class="admin-section">
      <div class="section-head"><h2>Recently added</h2><a class="btn btn-primary btn-small" href="#/listings/new">+ Add a business</a></div>
      ${recent.length ? html`<div class="table-wrap"><table class="table">
        <thead><tr><th>Business</th><th>Category</th><th>Location</th><th>Status</th><th>Expires</th><th>Added</th></tr></thead>
        <tbody>${recent.map((b) => html`<tr>
          <td><a href="#/listings/${b.id}">${b.name}</a></td>
          <td>${b.category?.name}</td><td>${b.location?.name}</td>
          <td>${statePill(listingState(b, today))}</td>
          <td>${fmtDate(b.expires_at)}</td><td>${fmtDate(b.created_at)}</td></tr>`)}</tbody></table></div>`
        : html`<p class="muted">No listings yet. <a href="#/listings/new">Add your first business</a>.</p>`}
    </section>`);
}
