// Listings that expire soon (or recently expired), with the owner's contact so you can message them.
import { sb, must, manilaToday, addDays, daysBetween } from '../sb.js';
import { html, mount, toast, peso, fmtDate } from '../ui.js';
import { telHref, messengerHref, mailHref } from '../../lib/format.js';
import { config } from '../../config.js';
import { openRenew } from './renew.js';

export default async function expiring(el) {
  const today = manilaToday();
  const rows = await must(sb.from('businesses')
    .select('id, slug, name, status, expires_at, package_id, is_sample, package:packages!package_id(name, price_php),'
      + ' location:locations!location_id(name), private:business_private(owner_name, owner_phone, owner_messenger, owner_email)')
    .eq('status', 'active')
    .gte('expires_at', addDays(today, -60))
    .lte('expires_at', addDays(today, 30))
    .order('expires_at'));

  const groups = [
    ['Already expired (last 60 days) — hidden from the site', rows.filter((r) => r.expires_at < today)],
    ['Expiring within 7 days', rows.filter((r) => r.expires_at >= today && r.expires_at <= addDays(today, 7))],
    ['Expiring within 30 days', rows.filter((r) => r.expires_at > addDays(today, 7))],
  ];

  const reminder = (b, owner) => `Hi ${owner.owner_name || ''}! This is ${config.brand.name}. Your listing for "${b.name}" `
    + `${b.expires_at < today ? 'expired on' : 'will expire on'} ${fmtDate(b.expires_at)}. `
    + `To keep it online, renew your ${b.package?.name || ''} package (${peso(b.package?.price_php || 0)}). `
    + `Payment via ${config.contact.paymentMethods}. Salamat!`;

  mount(el, html`
    <h1>Expiring soon</h1>
    <p class="muted">Message these owners before their listing disappears. "Copy reminder" copies a ready-made message.</p>
    ${groups.map(([title, list]) => html`<section class="admin-section">
      <h2>${title} <span class="muted">(${list.length})</span></h2>
      ${list.length ? html`<ul class="expiring-list">${list.map((b) => {
        const owner = (Array.isArray(b.private) ? b.private[0] : b.private) || {};
        const days = daysBetween(today, b.expires_at);
        const tel = telHref(owner.owner_phone); const msg = messengerHref(owner.owner_messenger); const mail = mailHref(owner.owner_email);
        return html`<li class="panel expiring-item">
          <div>
            <a href="#/listings/${b.id}"><strong>${b.name}</strong></a>${b.is_sample ? ' (sample)' : ''}
            <div class="muted small">${b.location?.name} · ${b.package?.name || 'No package'} · ${days < 0 ? `expired ${-days} day(s) ago` : days === 0 ? 'expires TODAY' : `${days} day(s) left`} (${fmtDate(b.expires_at)})</div>
            <div class="small">Owner: <strong>${owner.owner_name || '—'}</strong>
              ${owner.owner_phone ? html` · ${owner.owner_phone}` : ''}${owner.owner_email ? html` · ${owner.owner_email}` : ''}</div>
          </div>
          <div class="row-actions">
            ${tel ? html`<a class="btn btn-ghost btn-small" href="${tel}">Call</a>` : ''}
            ${msg ? html`<a class="btn btn-ghost btn-small" href="${msg}" target="_blank" rel="noopener">Messenger</a>` : ''}
            ${mail ? html`<a class="btn btn-ghost btn-small" href="${mail}?subject=${encodeURIComponent(`${config.brand.name} listing renewal`)}&body=${encodeURIComponent(reminder(b, owner))}">Email</a>` : ''}
            <button class="btn btn-ghost btn-small" type="button" data-copy="${b.id}">Copy reminder</button>
            <button class="btn btn-primary btn-small" type="button" data-renew="${b.id}">Renew</button>
          </div></li>`;
      })}</ul>` : html`<p class="muted">None.</p>`}
    </section>`)}`);

  el.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const b = rows.find((r) => r.id === btn.dataset.copy);
    const owner = (Array.isArray(b.private) ? b.private[0] : b.private) || {};
    try { await navigator.clipboard.writeText(reminder(b, owner)); toast('Reminder copied. Paste it in Messenger or SMS.'); }
    catch { toast('Could not copy. Your browser blocked the clipboard.', 'error'); }
  }));
  el.querySelectorAll('[data-renew]').forEach((btn) => btn.addEventListener('click', async () => {
    if (await openRenew(rows.find((r) => r.id === btn.dataset.renew))) expiring(el);
  }));
}
