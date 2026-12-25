// Listings that need renewing: expired lately or ending soon. Shared by the dashboard's To do list, the
// Expiring page and the number in the menu.
import { sb, must, mustCount, manilaToday, addDays, daysBetween } from './sb.js';
import { html, toast, peso, fmtDate, icon } from './ui.js';
import { telHref, messengerHref, mailHref } from '../lib/format.js';
import { config } from '../config.js';
import { openRenew } from './views/renew.js';

const PAST = 60;    // days after it expired that a listing is still worth a reminder
const AHEAD = 30;

/** Active listings that expired in the last 60 days or end in the next 30, soonest date first. */
export const loadDue = (today = manilaToday()) => must(sb.from('businesses')
  .select('id, slug, name, status, expires_at, package_id, is_sample, package:packages!package_id(name, price_php),'
    + ' location:locations!location_id(name), private:business_private(owner_name, owner_phone, owner_messenger, owner_email)')
  .eq('status', 'active')
  .gte('expires_at', addDays(today, -PAST))
  .lte('expires_at', addDays(today, AHEAD))
  .order('expires_at'));

/** How many of them are urgent: expired, or ending within a week. */
export async function countDue(today = manilaToday()) {
  const { count } = await mustCount(sb.from('businesses').select('id', { count: 'exact', head: true })
    .eq('status', 'active').gte('expires_at', addDays(today, -PAST)).lte('expires_at', addDays(today, 7)));
  return count || 0;
}

export const ownerOf = (b) => (Array.isArray(b.private) ? b.private[0] : b.private) || {};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export function dueText(b, today) {
  const days = daysBetween(today, b.expires_at);
  if (days < 0) return `Expired ${plural(-days, 'day')} ago, on ${fmtDate(b.expires_at)}`;
  if (days === 0) return 'Ends today';
  return `Ends in ${plural(days, 'day')}, on ${fmtDate(b.expires_at)}`;
}

/** The ready-made message to an owner. */
export const reminderText = (b, today) => `Hi ${ownerOf(b).owner_name || ''}! This is ${config.brand.name}. Your listing for "${b.name}" `
  + `${b.expires_at < today ? 'expired on' : 'will expire on'} ${fmtDate(b.expires_at)}. `
  + `To keep it online, renew your ${b.package?.name || ''} package (${peso(b.package?.price_php || 0)}). `
  + `Payment via ${config.contact.paymentMethods}. Salamat!`;

/** One listing as a row. full: also its place, package, owner and the ways to reach them. */
export function dueRow(b, today, { full = false } = {}) {
  const expired = b.expires_at < today;
  const o = ownerOf(b);
  const tel = telHref(o.owner_phone); const msg = messengerHref(o.owner_messenger); const mail = mailHref(o.owner_email);
  return html`<li class="due">
    <span class="tile ${expired ? 'tile--bad' : 'tile--warn'}">${icon(expired ? 'triangle-alert' : 'clock')}</span>
    <div class="due__text">
      <a href="#/listings/${b.id}">${b.name}</a>
      <span class="muted small">${dueText(b, today)}${full ? '' : expired ? '. Hidden from the site' : ''}</span>
      ${full ? html`<span class="muted small">${b.location?.name} · ${b.package?.name || 'No package'}${b.is_sample ? ' · Sample' : ''}</span>
        <span class="small">Owner: <strong>${o.owner_name || '—'}</strong>${o.owner_phone ? html` · <span class="num">${o.owner_phone}</span>` : ''}${o.owner_email ? html` · ${o.owner_email}` : ''}</span>` : ''}
    </div>
    <div class="due__actions">
      ${full && tel ? html`<a class="btn btn-ghost btn-small" href="${tel}">${icon('phone')}Call</a>` : ''}
      ${full && msg ? html`<a class="btn btn-ghost btn-small" href="${msg}" target="_blank" rel="noopener">${icon('message-circle')}Messenger</a>` : ''}
      ${full && mail ? html`<a class="btn btn-ghost btn-small" href="${mail}?subject=${encodeURIComponent(`${config.brand.name} listing renewal`)}&body=${encodeURIComponent(reminderText(b, today))}">${icon('mail')}Email</a>` : ''}
      <button class="btn btn-ghost btn-small" type="button" data-copy="${b.id}">${icon('copy')}Copy reminder<span class="sr-only"> for ${b.name}</span></button>
      <button class="btn btn-primary btn-small" type="button" data-renew="${b.id}">Renew<span class="sr-only"> ${b.name}</span></button>
    </div></li>`;
}

/** Makes the buttons of dueRow() work inside el. */
export function wireDue(el, rows, today, onRenewed) {
  el.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(reminderText(rows.find((r) => r.id === btn.dataset.copy), today)); toast('Reminder copied. Paste it in Messenger or SMS.'); }
    catch { toast('Could not copy. Your browser blocked the clipboard.', 'error'); }
  }));
  el.querySelectorAll('[data-renew]').forEach((btn) => btn.addEventListener('click', async () => {
    if (await openRenew(rows.find((r) => r.id === btn.dataset.renew))) onRenewed();
  }));
}
