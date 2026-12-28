// Listings that expire soon (or recently expired), with the owner's contact so you can message them.
import { manilaToday, addDays } from '../sb.js';
import { html, mount, pageHead, emptyBox } from '../ui.js';
import { loadDue, dueRow, wireDue } from '../due.js';

export default async function expiring(el) {
  const today = manilaToday();
  const week = addDays(today, 7);
  const rows = await loadDue(today);
  const groups = [
    ['Already expired', 'In the last 60 days. Hidden from the site.', rows.filter((r) => r.expires_at < today)],
    ['Ending within 7 days', '', rows.filter((r) => r.expires_at >= today && r.expires_at <= week)],
    ['Ending within 30 days', '', rows.filter((r) => r.expires_at > week)],
  ].filter(([, , list]) => list.length);

  mount(el, html`${pageHead('Expiring soon', { lead: '"Copy reminder" copies a ready-made message for the owner and notes the date.' })}
    <div class="sheet">
      ${groups.length ? groups.map(([title, note, list]) => html`<section class="panel">
        <div class="panel__head"><h2>${title}</h2><span class="tag">${list.length}</span></div>
        ${note ? html`<p class="muted small">${note}</p>` : ''}
        <ul class="due-list">${list.map((b) => dueRow(b, today, { full: true }))}</ul></section>`)
        : emptyBox('check', 'All caught up', 'Nothing expired in the last 60 days, and nothing ends in the next 30.')}
    </div>`);
  wireDue(el, rows, today, () => expiring(el), { full: true });
}
