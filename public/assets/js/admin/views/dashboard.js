// Dashboard: the numbers, what to do next, all listings by status, what ends next, what was added.
import { sb, must, listingState, manilaToday, daysBetween } from '../sb.js';
import { html, mount, peso, statePill, fmtDate, pageHead, icon } from '../ui.js';
import { loadDue, dueRow, wireDue } from '../due.js';

const SHOWN = 5;   // rows in the To do list; the Expiring page has them all
const shortDate = (iso) => fmtDate(iso).replace(/, \d{4}$/, '');

export default async function dashboard(el) {
  const today = manilaToday();
  const [stats, recent, due] = await Promise.all([
    must(sb.rpc('admin_stats')),
    must(sb.from('businesses')
      .select('id, name, status, starts_at, expires_at, created_at, is_sample, location:locations!location_id(name), category:categories!category_id(name)')
      .order('created_at', { ascending: false }).limit(5)),
    loadDue(today),
  ]);
  const expired = due.filter((b) => b.expires_at < today).reverse();   // the latest first
  const ending = due.filter((b) => b.expires_at >= today);
  const todo = [...expired, ...ending];
  const kpi = (name, tone, label, value, note, href) => html`<a class="kpi ${tone}" href="${href}">
    <span class="kpi__label"><span class="kpi__icon">${icon(name)}</span>${label}</span>
    <span class="kpi__value">${value}</span><span class="kpi__note">${note}</span></a>`;
  const task = (name, title, text, href, label) => html`<li class="due"><span class="tile">${icon(name)}</span>
    <div class="due__text"><strong>${title}</strong><span class="muted small">${text}</span></div>
    <div class="due__actions"><a class="btn btn-ghost btn-small" href="${href}">${label}</a></div></li>`;
  const parts = [['Live', stats.live, 'live', '#/listings?state=live'], ['Expired', stats.expired, 'expired', '#/listings?state=expired'],
    ['Drafts', stats.drafts, 'draft', '#/listings?state=draft'], ['Hidden', stats.hidden, 'hidden', '#/listings?state=hidden']];

  mount(el, html`${pageHead('Dashboard', {
    lead: new Date(`${today}T00:00:00Z`).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }),
    actions: html`<form class="find" id="find" role="search">${icon('search')}<label class="sr-only" for="find-q">Search a business by name</label>
        <input id="find-q" type="search" placeholder="Search a business"></form>
      <a class="btn btn-glass btn-small head-site" href="/" target="_blank" rel="noopener">View site ${icon('arrow-up-right')}</a>`,
    extra: html`<div class="kpis">
      ${kpi('store', '', 'Live listings', stats.live, 'visible on the site', '#/listings?state=live')}
      ${kpi('triangle-alert', stats.expired ? 'kpi--bad' : '', 'Expired', stats.expired, 'hidden from the site', '#/listings?state=expired')}
      ${kpi('clock', stats.expiring_30 ? 'kpi--warn' : '', 'Ending in 30 days', stats.expiring_30, ending.length ? `next one on ${shortDate(ending[0].expires_at)}` : 'none for now', '#/expiring')}
      ${kpi('wallet', '', 'Income this month', peso(stats.income_month), `${stats.payments_month} payment${stats.payments_month === 1 ? '' : 's'}`, '#/payments')}
    </div>`,
  })}
  <div class="sheet"><div class="dash">
    <section class="panel dash__todo">
      <div class="panel__head"><h2>To do</h2>${todo.length ? html`<a href="#/expiring">See all ${todo.length}</a>` : ''}</div>
      ${todo.length || stats.drafts || stats.incomplete || stats.samples ? html`<ul class="due-list">
        ${todo.slice(0, SHOWN).map((b) => dueRow(b, today))}
        ${stats.drafts ? task('pencil', `${stats.drafts} draft${stats.drafts === 1 ? '' : 's'} not on the site yet`, 'Finish them, or wait for the owner’s consent and payment', '#/listings?state=draft', 'Open drafts') : ''}
        ${stats.incomplete ? task('list-checks', `${stats.incomplete} listing${stats.incomplete === 1 ? ' is' : 's are'} not complete`, 'Photos, opening hours or a map location are missing', '#/listings?state=missing', 'Open the list') : ''}
        ${stats.samples ? task('info', `${stats.samples} sample listings`, 'Delete these before launch', '#/settings', 'Open settings') : ''}
      </ul>` : html`<p class="all-done">${icon('check')}<span><strong>All caught up.</strong> Nothing to renew.</span></p>`}
    </section>
    <div class="dash__side">
      <section class="panel"><div class="panel__head"><h2>All listings</h2><a href="#/listings">See all</a></div>
        <div class="split" aria-hidden="true">${parts.filter(([, n]) => n).map(([, n, key]) => html`<span class="split__part split__part--${key}" data-grow="${n}"></span>`)}</div>
        <ul class="legend">${parts.map(([label, n, key, href]) => html`<li><a href="${href}"><span class="dot dot--${key}"></span>${label}<b>${n}</b></a></li>`)}</ul>
      </section>
      <section class="panel"><div class="panel__head"><h2>Ending next</h2></div>
        ${ending.length ? html`<ol class="ahead"><li class="ahead__now" data-day="0"><span class="ahead__label">Today</span></li>
          ${ending.map((b) => html`<li data-day="${daysBetween(today, b.expires_at)}"><a href="#/listings/${b.id}" title="${b.name}: ends ${fmtDate(b.expires_at)}">
            <span class="ahead__label">${shortDate(b.expires_at)}</span><span class="sr-only"> ${b.name}</span></a></li>`)}</ol>
          <p class="muted small ahead__note">The next 30 days</p>` : html`<p class="muted">Nothing ends in the next 30 days.</p>`}
      </section>
    </div>
    <section class="panel dash__recent">
      <div class="panel__head"><h2>Recently added</h2><a href="#/listings/new">Add a business</a></div>
      ${recent.length ? html`<table class="table stack"><thead><tr><th>Business</th><th>Category</th><th>Location</th><th>Status</th><th>Ends</th></tr></thead>
        <tbody>${recent.map((b) => html`<tr><td class="c-name"><a href="#/listings/${b.id}">${b.name}</a></td>
          <td>${b.category?.name}</td><td>${b.location?.name}</td>
          <td class="c-status">${statePill(listingState(b, today))}</td><td class="c-date" data-l="Ends">${fmtDate(b.expires_at)}</td></tr>`)}</tbody></table>`
        : html`<p class="muted">No listings yet. <a href="#/listings/new">Add your first business</a>.</p>`}
    </section>
  </div></div>`);

  // Sizes come from the numbers, so they are set here: the site's security rules allow no inline styles in HTML
  el.querySelectorAll('[data-grow]').forEach((s) => { s.style.flexGrow = s.dataset.grow; });
  let last = -9;
  el.querySelectorAll('.ahead [data-day]').forEach((li) => {
    const day = Number(li.dataset.day);
    li.style.left = `${(day / 30) * 100}%`;
    if (li.matches('.ahead__now')) return;                            // "Today" is above the line
    if (day - last < 5) li.classList.add('is-tight');                 // too close for a label of its own
    else last = day;
  });
  el.querySelector('#find').addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/listings?q=${encodeURIComponent(el.querySelector('#find-q').value.trim())}`;
  });
  wireDue(el, due, today, () => dashboard(el));
}
