// Listings that need renewing: expired lately or ending soon. Shared by the dashboard's To do list, the
// Expiring page and the number in the menu.
import { sb, must, mustCount, manilaToday, addDays, daysBetween } from './sb.js';
import { html, mount, toast, peso, fmtDate, icon } from './ui.js';
import { telHref, messengerHref, mailHref } from '../lib/format.js';
import { config } from '../config.js';
import { loadCounts, ownerCounts } from './counts.js';
import { openRenew } from './views/renew.js';

const PAST = 60;    // days after it expired that a listing is still worth a reminder
const AHEAD = 30;

/** Active listings that expired in the last 60 days or end in the next 30, soonest date first; counts: their views and taps. */
export async function loadDue(today = manilaToday()) {
  const rows = await loadRows(today);
  const counts = await loadCounts(rows.map((b) => b.id)).catch((err) => { console.error(err); return new Map(); });
  return rows.map((b) => ({ ...b, counts: counts.get(b.id) || null }));
}
const loadRows = (today) => must(sb.from('businesses')
  .select('id, slug, name, status, expires_at, package_id, is_sample, package:packages!package_id(name, price_php),'
    + ' location:locations!location_id(name), private:business_private(owner_name, owner_phone, owner_messenger, owner_email, reminded_on, reminded_for)')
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
  + `${b.counts?.views ? `${ownerCounts(b.counts)} ` : ''}To keep it online, renew your ${b.package?.name || ''} package (${peso(b.package?.price_php || 0)}). `
  + `Payment via ${config.contact.paymentMethods}. Salamat!`;

/**
 * The day this owner was last reminded, or null. A reminder is about one expiry date (reminded_for):
 * after a renewal, or when the date is changed, it no longer counts.
 */
export function remindedOn(b) {
  const o = ownerOf(b);
  return o.reminded_on && o.reminded_for === b.expires_at ? o.reminded_on : null;
}

export function remindedText(on, today) {
  const days = daysBetween(on, today);
  return `Reminded ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago, on ${fmtDate(on)}`}`;
}

/** The line about the last reminder. On the Expiring page (full) with a button to set or remove it. */
function reminderNote(b, today, full) {
  const on = remindedOn(b);
  const name = html`<span class="sr-only"> (${b.name})</span>`;
  if (!full) return on ? html`<span class="due__told">${icon('check')}${remindedText(on, today)}</span>` : '';
  return on
    ? html`<span class="due__told">${icon('check')}${remindedText(on, today)}</span><button type="button" class="linklike" data-told="">Remove note${name}</button>`
    : html`<span class="muted">Not reminded yet</span><button type="button" class="linklike" data-told="yes">Mark as reminded${name}</button>`;
}

/** Saves the day of the last reminder (null: none) in the private details and in b. */
async function setReminded(b, day) {
  const note = { reminded_on: day, reminded_for: day && b.expires_at };
  await must(sb.from('business_private').upsert({ business_id: b.id, ...note }));
  b.private = { ...ownerOf(b), ...note };
}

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
      <span class="small due__note" data-reminder="${b.id}">${reminderNote(b, today, full)}</span>
    </div>
    <div class="due__actions">
      ${full && tel ? html`<a class="btn btn-ghost btn-small" href="${tel}">${icon('phone')}Call</a>` : ''}
      ${full && msg ? html`<a class="btn btn-ghost btn-small" href="${msg}" target="_blank" rel="noopener">${icon('message-circle')}Messenger</a>` : ''}
      ${full && mail ? html`<a class="btn btn-ghost btn-small" data-mail="${b.id}" href="${mail}?subject=${encodeURIComponent(`${config.brand.name} listing renewal`)}&body=${encodeURIComponent(reminderText(b, today))}">${icon('mail')}Email</a>` : ''}
      <button class="btn btn-ghost btn-small" type="button" data-copy="${b.id}">${icon('copy')}Copy reminder<span class="sr-only"> for ${b.name}</span></button>
      <button class="btn btn-primary btn-small" type="button" data-renew="${b.id}">Renew<span class="sr-only"> ${b.name}</span></button>
    </div></li>`;
}

/** Makes the buttons of dueRow() work inside el. full: the same as for dueRow(). */
export function wireDue(el, rows, today, onRenewed, { full = false } = {}) {
  const find = (id) => rows.find((r) => r.id === id);
  /** Saves the note (or removes it) and shows it in the row. done, failed: what to say after it. */
  const remind = async (b, done, failed, { remove = false } = {}) => {
    const now = manilaToday();   // the page may have been open since yesterday
    try { await setReminded(b, remove ? null : now); } catch (err) { console.error(err); toast(failed, 'error'); return; }
    mount(el.querySelector(`[data-reminder="${b.id}"]`), reminderNote(b, now, full));
    toast(done);
  };
  el.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const b = find(btn.dataset.copy);
    try { await navigator.clipboard.writeText(reminderText(b, manilaToday())); }
    catch { toast('Could not copy. Your browser blocked the clipboard.', 'error'); return; }
    remind(b, 'Reminder copied and noted. Paste it in Messenger or SMS.', 'Reminder copied. Paste it in Messenger or SMS. The note "Reminded today" could not be saved.');
  }));
  el.querySelectorAll('[data-mail]').forEach((a) => a.addEventListener('click', () => remind(find(a.dataset.mail),
    'Your email app opens with the reminder. Noted as reminded today.', 'The note "Reminded today" could not be saved.')));
  el.querySelectorAll('[data-reminder]').forEach((box) => box.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-told]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    const remove = !btn.dataset.told;
    await remind(find(box.dataset.reminder), remove ? 'Note removed.' : 'Noted as reminded today.', 'The note could not be saved. Try again.', { remove });
    btn.disabled = false;
    box.querySelector('[data-told]')?.focus({ preventScroll: true });   // the button was drawn again
  }));
  el.querySelectorAll('[data-renew]').forEach((btn) => btn.addEventListener('click', async () => {
    if (await openRenew(rows.find((r) => r.id === btn.dataset.renew))) onRenewed();
  }));
}
