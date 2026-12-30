// "Views and taps" of one listing in its form: how often the page was opened, per day, and which buttons were used.
import { html, mount, toast, errorBox, fmtDate, icon } from '../ui.js';
import { loadDays, countsText, ownerCounts, DAYS_BACK } from '../counts.js';
import { scaleTop } from '../year.js';

const short = (iso) => fmtDate(iso).replace(/, \d{4}$/, '');

/** onNote: the short text for the closed part. */
export async function visitsPanel(box, b, onNote) {
  let c;
  try { c = await loadDays(b.id); } catch (err) { mount(box, errorBox(err)); onNote('Not loaded'); return; }
  onNote(c.views || c.taps ? countsText(c) : 'None yet');
  if (!c.views && !c.taps) {
    mount(box, html`<p class="muted">Nothing counted in the last ${DAYS_BACK} days. Every time a visitor opens this page or taps a button like Call, it is added here.</p>`);
    return;
  }
  const top = scaleTop(Math.max(...c.days.map((d) => d.views), 4));
  const busiest = c.days.reduce((a, d) => (d.views > a.views ? d : a));
  const tip = (d) => `${d.views} view${d.views === 1 ? '' : 's'}${d.taps ? `, ${d.taps} tap${d.taps === 1 ? '' : 's'}` : ''}`;
  mount(box, html`<p class="part__who">The last ${DAYS_BACK} days. Only you can see this.</p>
    <div class="visits">
      <div class="visits__sum"><span><strong>${c.views.toLocaleString('en-PH')}</strong>page views</span><span><strong>${c.taps.toLocaleString('en-PH')}</strong>button taps</span></div>
      <figure class="visits__chart"><figcaption>Page views per day</figcaption>
        <div class="visits__plot"><div class="visits__lines" aria-hidden="true"><span>${top}</span><span>${top / 2}</span></div>
          <div class="visits__bars" role="img" aria-label="Page views per day. The most were ${busiest.views}, on ${fmtDate(busiest.day)}.">${c.days.map((d) => html`<span class="visits__day" data-share="${d.views / top}"><span class="visits__bar"></span><span class="visits__tip"><strong>${tip(d)}</strong>${short(d.day)}</span></span>`)}</div>
          <div class="visits__ends" aria-hidden="true"><span>${short(c.days[0].day)}</span><span>Today</span></div></div>
      </figure>
      ${c.kinds.length ? html`<div><h3 class="part__sub">Buttons tapped</h3><ul class="visits__kinds">${c.kinds.map(([name, n]) => html`<li>${name}<strong>${n.toLocaleString('en-PH')}</strong></li>`)}</ul></div>` : ''}
    </div>
    ${c.views ? html`<p><button type="button" class="btn btn-soft" id="visits-copy">${icon('copy')}Copy for the owner</button></p>` : ''}
    <p class="field-hint">A visitor counts once per button and per visit. Your own visits are not counted in this browser. Take the numbers as a good guess, not an exact count.</p>`);
  box.querySelectorAll('[data-share]').forEach((d) => { d.firstElementChild.style.height = `${d.dataset.share * 100}%`; });
  box.querySelector('#visits-copy')?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(`Your listing "${b.name}": ${ownerCounts(c).replace(/^In/, 'in')}`); toast('Copied. Paste it in Messenger or SMS.'); }
    catch { toast('Could not copy. Your browser blocked the clipboard.', 'error'); }
  });
}
