// Add / edit a business: public fields, private owner fields, hours, photos.
import { sb, must, mustChange, manilaToday, addMonths, slugify, photoUrl, removePhotoFiles, listingState } from '../sb.js';
import { html, mount, toast, confirmDialog, busy, errorBox, statePill, peso, fmtDate, pageHead, icon } from '../ui.js';
import { placeSearch } from '../../components/place-search.js';
import { preparePhoto, preparePicture, decode, ACCEPTED } from '../image.js';
import { cropDialog } from '../crop.js';
import { DAYS } from '../../lib/hours.js';
import { config } from '../../config.js';
import { openRenew } from './renew.js';
import { visitsPanel } from './visits.js';
import { scopeProblem, packageGap } from '../featured.js';
import { findMistakes, mistakeMarks, PREVIEW_NEEDS } from '../mistakes.js';
import { watchForm, hasUnsaved, forgetUnsaved } from '../unsaved.js';
import { previewData, PREVIEW_KEY } from '../preview-data.js';
import { makeSortable, moved } from '../sortable.js';
import { priceEditor } from '../price-list.js';
import { missingInfo, MISSING } from '../missing.js';
import { parseSpot } from '../centres.js';
import { pickSpot } from '../spot-picker.js';

const DAY_LABEL = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const opt = (v, label, sel) => html`<option value="${v}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${label}</option>`;
const val = (form, name) => (form.elements[name]?.value ?? '').trim();
const nul = (s) => (s === '' ? null : s);
/** Does this city belong to a province? (Metro Manila and a few other cities do not.) */
const cityHasProvince = async (id) =>
  (await must(sb.from('locations').select('province_id').eq('id', id).single())).province_id !== null;

function hoursEditor(hours) {
  const fromIn = (v) => (v === '24:00' ? '00:00' : v || '');
  return html`<div class="hours-editor">
    ${DAYS.map((d) => {
      const r = Array.isArray(hours?.[d]) ? hours[d] : [];
      const closed = hours ? r.length === 0 : d === 'sun';
      return html`<div class="hours-row" role="group" aria-labelledby="day-${d}" data-day="${d}">
        <strong class="hours-day" id="day-${d}">${DAY_LABEL[d]}</strong>
        <label class="check"><input type="checkbox" name="closed_${d}" ${closed ? 'checked' : ''}> Closed</label>
        <div class="hours-times">
          <label><span>From</span><input class="input input-time" type="time" name="o1_${d}" value="${fromIn(r[0]?.[0]) || (hours ? '' : '08:00')}"></label>
          <label><span>To</span><input class="input input-time" type="time" name="c1_${d}" value="${fromIn(r[0]?.[1]) || (hours ? '' : '17:00')}"></label>
        </div>
        <details class="hours-more" ${r[1] ? 'open' : ''}><summary>2nd time</summary><div class="hours-times">
          <label><span>From</span><input class="input input-time" type="time" name="o2_${d}" value="${fromIn(r[1]?.[0])}"></label>
          <label><span>To</span><input class="input input-time" type="time" name="c2_${d}" value="${fromIn(r[1]?.[1])}"></label>
        </div></details>
      </div>`;
    })}
    <p class="field-hint">Same open and close time 00:00–00:00 = open 24 hours. A closing time earlier than the opening time (e.g. 6 PM – 2 AM) means past midnight.</p>
    <button type="button" class="btn btn-ghost btn-small" id="copy-mon">Copy Monday to all days</button>
  </div>`;
}

function readHours(form) {
  const out = {};
  let any = false;
  for (const d of DAYS) {
    out[d] = [];
    if (form.elements[`closed_${d}`].checked) continue;
    for (const n of ['1', '2']) {
      const o = form.elements[`o${n}_${d}`].value; let c = form.elements[`c${n}_${d}`].value;
      if (!o || !c) continue;
      if (c === '00:00') c = '24:00';
      out[d].push([o, c]);
      any = true;
    }
  }
  const note = val(form, 'hours_note');
  if (note) out.note = note;
  return any || note ? out : null;
}

// The parts of the form, in order: [id, title, icon]. Photos and visits come after the listing exists.
const PARTS = [
  ['details', 'Business details', 'store'], ['contact', 'Contact buttons', 'phone'], ['hours', 'Opening hours', 'clock'],
  ['prices', 'Prices and notice', 'tag'], ['package', 'Listing and package', 'package'], ['owner', 'Owner and consent', 'user'], ['photos', 'Photos', 'image'],
  ['visits', 'Views and taps', 'chart'],
];

/** One part that opens and closes. data-note is the short summary on the right (see showNotes). */
function part(id, body, { open = false, next = true } = {}) {
  const i = PARTS.findIndex(([key]) => key === id);
  const [, title, name] = PARTS[i];
  const after = next && PARTS[i + 1];
  return html`<details class="panel part" id="part-${id}" ${open ? 'open' : ''}>
    <summary><span class="tile tile--teal">${icon(name)}</span><h2>${title}</h2><span class="part__note" data-note="${id}"></span>${icon('chevron-down')}</summary>
    <div class="part__body">${body}
      ${after ? html`<button type="button" class="btn btn-soft btn-small part__next" data-next="${after[0]}">Next: ${after[1]}${icon('arrow-right')}</button>` : ''}</div>
  </details>`;
}

function openPart(el, id, { scroll = true } = {}) {
  const box = el.querySelector(`#part-${id}`);
  if (!box) return;
  box.open = true;
  if (scroll) box.scrollIntoView({ block: 'start' });
  return box;
}

// What "Copy this listing" takes along, for a second branch or a similar business. Not: the town, address and
// map location (another branch is somewhere else), photos, notice, dates, Featured, notes and the owner's consent.
const COPIED = ['category_id', 'short_description', 'description', 'tags', 'phone', 'messenger', 'whatsapp', 'email',
  'facebook_url', 'website_url', 'hours', 'price_list', 'package_id'];
const COPIED_OWNER = ['owner_name', 'owner_phone', 'owner_messenger', 'owner_email'];

export default async function edit(el, { params, query, open }) {
  const id = params.id;
  // Which parts are open: the first one, or the same ones as before a save
  const isOpen = (key) => (open ? open.includes(key) : key === 'details');
  const [cats, pkgs] = await Promise.all([
    must(sb.from('categories').select('id,name,slug,is_active').order('sort_order')),
    must(sb.from('packages').select('id,name,price_php,duration_months,photo_limit,allows_featured,is_active').order('sort_order')),
  ]);
  let b = null; let priv = null;
  if (id) {
    b = await must(sb.from('businesses')
      .select('*, location:locations!location_id(id,name,slug,area_slug, province:provinces!province_id(name), region:regions!region_id(name))')
      .eq('id', id).maybeSingle());
    if (!b) { mount(el, html`${pageHead('Listing not found')}<div class="sheet"><p class="notice">It may have been deleted. <a href="#/listings">Back to listings</a></p></div>`); return; }
    priv = await must(sb.from('business_private').select('*').eq('business_id', id).maybeSingle());
  }
  // "Copy this listing": a new one, filled in from another. Nothing is saved until "Create listing".
  const from = id ? null : query?.get('from');
  let copy = null; let copyOwner = null;
  if (from) {
    [copy, copyOwner] = await Promise.all([
      must(sb.from('businesses').select(['name', ...COPIED].join(',')).eq('id', from).maybeSingle()),
      must(sb.from('business_private').select(COPIED_OWNER.join(',')).eq('business_id', from).maybeSingle())]);
  }
  const today = manilaToday();
  const defPkg = pkgs.find((k) => k.id === copy?.package_id) || pkgs.find((p) => p.name.toLowerCase() === 'basic') || pkgs[0];
  const v = b || {
    ...copy, status: 'draft', package_id: defPkg?.id, starts_at: today,
    expires_at: addMonths(today, defPkg?.duration_months || 12), tags: copy?.tags || [], is_featured: false,
  };
  const p = priv || { ...copyOwner, consent_to_publish: false };
  let place = b?.location ? { id: b.location.id, name: b.location.name, slug: b.location.slug, area_slug: b.location.area_slug, hasProvince: !!b.location.province } : null;
  let slugTouched = !!b;

  if (el.isConnected) document.title = `${b ? `Edit: ${b.name}` : 'Add a business'} | KapitBiz Admin`;
  const state = b && listingState(b, today);
  mount(el, html`${pageHead(b ? b.name : 'Add a business', {
    back: html`<a class="back" href="#/listings">${icon('arrow-left')}Listings</a>`,
    lead: b ? '' : 'It starts as a Draft, so nobody sees it until you are ready.',
    actions: b ? html`${statePill(state)}
      ${state.key === 'live' || state.key === 'expiring' ? html`<a class="btn btn-glass btn-small" href="/b/${b.slug}" target="_blank" rel="noopener">View page ${icon('arrow-up-right')}</a>` : ''}
      <button class="btn btn-accent btn-small" type="button" id="renew">Renew / payment</button>` : '',
  })}
    <div class="sheet"><div class="form-page">
    ${b?.is_sample ? html`<p class="notice">This is SAMPLE data.</p>` : ''}
    ${copy ? html`<p class="notice" id="copied"><strong>Copied from ${copy.name}.</strong> Still to do: change the name if needed, choose the town, and fill in the address.
      Photos and the owner's consent are not copied. Nothing is saved until you press "Create listing".</p>`
      : from ? html`<p class="notice">The listing you wanted to copy was not found, so this form is empty.</p>` : ''}
    ${b ? html`<div class="missing" id="missing" role="status" hidden></div>` : ''}
    <form id="biz" class="admin-form" novalidate>
      ${part('details', html`<p class="part__who">Everyone can see this.</p>
        <div class="form-grid">
          <div class="field span-2"><label class="field-label" for="name">Business name *</label>
            <input id="name" name="name" class="input" required minlength="2" maxlength="120" value="${v.name || ''}"></div>
          <div class="field"><label class="field-label" for="category_id">Category *</label>
            <select id="category_id" name="category_id" class="input" required>${opt('', 'Choose…', v.category_id)}
              ${cats.map((c) => opt(c.id, c.is_active ? c.name : `${c.name} (inactive)`, v.category_id))}</select></div>
          <div class="field" id="loc-field"></div>
          <div class="field span-2"><label class="field-label" for="address">Address (barangay, street, landmark)</label>
            <input id="address" name="address" class="input" maxlength="300" value="${v.address || ''}"></div>
          <div class="field span-2 spot" role="group" aria-labelledby="spot-title">
            <span class="field-label" id="spot-title">Map location</span>
            <div class="spot__buttons"><button type="button" class="btn btn-soft" id="spot-pick">${icon('map-pin')}<span>Pick on the map</span></button>
              <button type="button" class="btn btn-ghost" id="spot-clear" hidden>Remove pin</button></div>
            <div class="spot__numbers">
              <label class="field-label" for="latitude">Latitude<input id="latitude" name="latitude" class="input" inputmode="decimal" value="${v.latitude ?? ''}" placeholder="10.3157"></label>
              <label class="field-label" for="longitude">Longitude<input id="longitude" name="longitude" class="input" inputmode="decimal" value="${v.longitude ?? ''}" placeholder="123.8854"></label>
            </div>
            <span class="field-hint">For the map and “Near me”. You can also paste both numbers from Google Maps in the first box.</span></div>
          <div class="field span-2"><label class="field-label" for="slug">Web address</label>
            <div class="slug-row"><span class="muted">/b/</span><input id="slug" name="slug" class="input" maxlength="90" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${v.slug || ''}"></div>
            <span class="field-hint">Lowercase letters, numbers and dashes. ${b ? 'After you print a QR poster or share the link, leave this as it is.' : 'Filled in automatically from the name and town.'}</span></div>
          <div class="field span-2"><label class="field-label" for="short_description">Short description (shown on cards, max 200)</label>
            <input id="short_description" name="short_description" class="input" maxlength="200" value="${v.short_description || ''}"></div>
          <div class="field span-2"><label class="field-label" for="description">Long description</label>
            <textarea id="description" name="description" class="input" maxlength="5000" rows="6">${v.description || ''}</textarea></div>
          <div class="field span-2"><label class="field-label" for="tags">Services / tags (comma separated)</label>
            <input id="tags" name="tags" class="input" value="${(v.tags || []).join(', ')}" placeholder="e.g. lechon, catering, delivery">
            <span class="field-hint">Customers can find the business by these words.</span></div>
        </div>`, { open: isOpen('details') })}

      ${part('contact', html`<p class="part__who">Everyone can see this. Empty ones get no button.</p>
        <div class="form-grid">
          <div class="field"><label class="field-label" for="phone">Phone (tap to call)</label>
            <input id="phone" name="phone" class="input" type="tel" maxlength="40" value="${v.phone || ''}" placeholder="0917 123 4567"></div>
          <div class="field"><label class="field-label" for="messenger">Messenger (page username or m.me link)</label>
            <input id="messenger" name="messenger" class="input" maxlength="200" value="${v.messenger || ''}" placeholder="lolanenas or https://m.me/lolanenas"></div>
          <div class="field"><label class="field-label" for="whatsapp">WhatsApp number</label>
            <input id="whatsapp" name="whatsapp" class="input" type="tel" maxlength="40" value="${v.whatsapp || ''}"></div>
          <div class="field"><label class="field-label" for="email">Public email</label>
            <input id="email" name="email" class="input" type="email" maxlength="200" value="${v.email || ''}"></div>
          <div class="field"><label class="field-label" for="facebook_url">Facebook page link</label>
            <input id="facebook_url" name="facebook_url" class="input" type="url" maxlength="300" value="${v.facebook_url || ''}" placeholder="https://www.facebook.com/..."></div>
          <div class="field"><label class="field-label" for="website_url">Website</label>
            <input id="website_url" name="website_url" class="input" type="url" maxlength="300" value="${v.website_url || ''}" placeholder="https://..."></div>
        </div>`, { open: isOpen('contact') })}

      ${part('hours', html`<p class="part__who">Everyone can see this.</p>
        ${hoursEditor(v.hours)}
        <div class="field"><label class="field-label" for="hours_note">Hours note (optional)</label>
          <input id="hours_note" name="hours_note" class="input" maxlength="150" value="${v.hours?.note || ''}" placeholder="e.g. Closed on holidays"></div>`, { open: isOpen('hours') })}

      ${part('prices', html`<p class="part__who">Everyone can see this. Leave it empty if there is nothing to tell.</p>
        <div class="form-grid">
          <div class="field span-2"><label class="field-label" for="notice">Notice for customers (max 160)</label>
            <input id="notice" name="notice" class="input" maxlength="160" value="${v.notice || ''}" placeholder="e.g. Closed on January 1, or 10% off this week"></div>
          <div class="field"><label class="field-label" for="notice_until">Last day to show the notice</label>
            <input id="notice_until" name="notice_until" class="input" type="date" value="${v.notice_until || ''}">
            <span class="field-hint" id="notice-hint">It disappears by itself after this day. Empty: it stays until you remove it.</span></div>
        </div>
        <h3 class="part__sub">Price list</h3>
        <p class="field-hint">A plain number gets the ₱ sign. You can also type “from ₱500” or “ask”.</p>
        <div id="prices"></div>`, { open: isOpen('prices') })}

      ${part('package', html`
        <div class="form-grid">
          <div class="field"><label class="field-label" for="package_id">Package</label>
            <select id="package_id" name="package_id" class="input">${v.package_id ? '' : opt('', 'No package yet', '')}${pkgs.map((k) => opt(k.id, `${k.name} — ${peso(k.price_php)} (${k.photo_limit} photos)`, v.package_id))}</select></div>
          <div class="field"><label class="field-label" for="status">Status</label>
            <select id="status" name="status" class="input">
              ${opt('draft', 'Draft (not shown)', v.status)}${opt('active', 'Active (shown while not expired)', v.status)}${opt('hidden', 'Hidden (not shown)', v.status)}</select></div>
          <div class="field"><label class="field-label" for="starts_at">Start date</label>
            <input id="starts_at" name="starts_at" class="input" type="date" value="${v.starts_at || ''}"></div>
          <div class="field"><label class="field-label" for="expires_at">Expiry date</label>
            <input id="expires_at" name="expires_at" class="input" type="date" value="${v.expires_at || ''}">
            <span class="field-hint">Shown until the end of this day (Philippine time). Leave empty for no expiry.</span></div>
          <div class="field"><label class="check"><input type="checkbox" name="is_featured" id="is_featured" ${v.is_featured ? 'checked' : ''}> Featured</label>
            <span class="field-hint" id="feat-hint" role="status"></span></div>
          <div class="field"><label class="field-label" for="featured_scope">Featured in</label>
            <select id="featured_scope" name="featured_scope" class="input">
              ${opt('city', 'Its city / municipality', v.featured_scope || 'city')}${opt('province', 'Its whole province', v.featured_scope)}
              ${opt('nationwide', 'Nationwide (+ homepage)', v.featured_scope)}</select>
            <span class="field-hint" id="scope-hint" role="status"></span></div>
        </div>`, { open: isOpen('package') })}

      ${part('owner', html`<p class="part__who part__who--private">${icon('info')}Private. Never shown on the site.</p>
        <div class="form-grid">
          <div class="field"><label class="field-label" for="owner_name">Owner name</label>
            <input id="owner_name" name="owner_name" class="input" maxlength="120" value="${p.owner_name || ''}"></div>
          <div class="field"><label class="field-label" for="owner_phone">Owner phone</label>
            <input id="owner_phone" name="owner_phone" class="input" type="tel" maxlength="40" value="${p.owner_phone || ''}"></div>
          <div class="field"><label class="field-label" for="owner_messenger">Owner Messenger</label>
            <input id="owner_messenger" name="owner_messenger" class="input" maxlength="200" value="${p.owner_messenger || ''}"></div>
          <div class="field"><label class="field-label" for="owner_email">Owner email</label>
            <input id="owner_email" name="owner_email" class="input" type="email" maxlength="200" value="${p.owner_email || ''}"></div>
          <div class="field span-2"><label class="field-label" for="notes">Notes</label>
            <textarea id="notes" name="notes" class="input" rows="3" maxlength="5000">${p.notes || ''}</textarea></div>
          <div class="field span-2 consent">
            <label class="check"><input type="checkbox" name="consent_to_publish" id="consent" ${p.consent_to_publish ? 'checked' : ''}>
              <strong>The owner agreed that these business details may be published.</strong></label>
            <span class="field-hint">Required before a listing can be Active (Data Privacy Act). Keep the owner's message as proof.</span>
            <label class="field-label" for="consent_date">Date of consent</label>
            <input id="consent_date" name="consent_date" class="input" type="date" value="${p.consent_date || ''}">
          </div>
        </div>`, { open: isOpen('owner'), next: !!b })}
    </form>
    ${b ? part('photos', html`<div id="photos"></div>`, { open: isOpen('photos'), next: false }) : ''}
    ${b ? part('visits', html`<div id="visits"></div>`, { open: isOpen('visits'), next: false }) : html`<p class="muted form-after">You can add photos after creating the listing.</p>`}
    ${b ? html`<div class="form-after form-after--row"><a class="btn" href="#/listings/new?from=${b.id}" id="copy">${icon('copy')}Copy this listing</a>
      ${state.key === 'live' || state.key === 'expiring' ? html`<a class="btn" href="/admin/poster?b=${encodeURIComponent(b.slug)}" target="_blank" rel="noopener" id="poster">${icon('qr-code')}QR poster<span class="sr-only"> (opens in a new tab)</span></a>` : ''}
      <button class="btn btn-danger" type="button" id="delete">Delete this listing…</button></div>` : ''}
    <div class="form-actions sticky-actions">
      <button class="btn btn-primary" type="submit" form="biz" id="save">${b ? 'Save changes' : 'Create listing'}</button>
      <a class="btn" href="/admin/preview" target="_blank" rel="noopener" id="preview">${icon('eye')}Preview<span class="sr-only"> (opens in a new tab)</span></a>
      <a class="btn btn-ghost" href="#/listings">Cancel</a>
    </div></div></div>`);

  const form = el.querySelector('#biz');
  const $ = (s) => el.querySelector(s);
  let photos = b ? null : [];   // null: still loading, false: could not be loaded
  const prices = priceEditor($('#prices'), v.price_list, () => refresh());

  let found = [];   // the last search results for the town
  const findTowns = async (q) => {
    found = await must(sb.rpc('search_places', { p_q: q, p_limit: 25 }));
    refresh();
    return found;
  };
  const town = placeSearch($('#loc-field'), {
    label: 'City / municipality *', placeholder: 'Type any town in the Philippines…', kinds: ['city'], required: true,
    initial: place, fetcher: findTowns,
    onSelect: async (pl) => {
      const picked = pl ? { id: pl.id, name: pl.name, slug: pl.slug, area_slug: pl.area_slug, hasProvince: null } : null;
      place = picked;
      autoSlug();
      featureHint();
      if (!picked) return;
      try { picked.hasProvince = await cityHasProvince(picked.id); } catch { return; }   // asked again on save
      if (place === picked) featureHint();
    },
  });

  function autoSlug() {
    if (slugTouched) return;
    $('#slug').value = slugify([val(form, 'name'), place?.slug].filter(Boolean).join(' '));
  }
  $('#name').addEventListener('input', autoSlug);
  $('#slug').addEventListener('input', () => { slugTouched = true; });

  // The map location: from the map, typed, or pasted as "10.3157, 123.8854" into either box
  const setSpot = (s) => { $('#latitude').value = s ? s.lat : ''; $('#longitude').value = s ? s.lng : ''; refresh(); };
  const spotNow = () => (findMistakes(typed()).some(([f]) => f === '#latitude' || f === '#longitude') || !val(form, 'latitude') ? null
    : { lat: Number(val(form, 'latitude')), lng: Number(val(form, 'longitude')) });
  for (const box of [$('#latitude'), $('#longitude')]) {
    box.addEventListener('paste', (e) => {
      const s = parseSpot(e.clipboardData?.getData('text') || '');
      if (s) { e.preventDefault(); setSpot(s); toast('Both numbers filled in.'); }
    });
    box.addEventListener('change', () => { const s = parseSpot(box.value); if (s) setSpot(s); });
  }
  $('#spot-clear').addEventListener('click', () => { setSpot(null); $('#spot-pick').focus(); });
  $('#spot-pick').addEventListener('click', async () => {
    const s = await pickSpot({ spot: spotNow(), areaSlug: place?.area_slug, name: val(form, 'name') });
    if (s && form.isConnected) { setSpot(s); toast(`Map location set. Press "${b ? 'Save changes' : 'Create listing'}" to keep it.`); }
  });

  // What is typed now, for the checks (mistakes.js)
  const slugNow = () => slugify(val(form, 'slug') || [val(form, 'name'), place?.slug].filter(Boolean).join(' '));
  // Chosen from the list, or its name changed and put back. Many towns share a name (San Fernando, San Jose...):
  // there the name alone is not enough, it could mean the other one. 25 results: maybe not all of them.
  const onlyOne = () => found.length < 25 && found.filter((f) => f.kind === 'city' && f.name === place.name).length === 1;
  const townChosen = () => !!place && (!!town.value || (town.input.value.trim() === place.name && onlyOne()));
  let takenSlug = '';   // a web address the database refused, because another listing has it
  const typed = () => ({
    name: val(form, 'name'), category: val(form, 'category_id'), town: townChosen(), slug: slugNow(), takenSlug,
    facebook: val(form, 'facebook_url'), website: val(form, 'website_url'), email: val(form, 'email'),
    latitude: val(form, 'latitude'), longitude: val(form, 'longitude'), prices: prices.rows(), pasted: prices.waiting(),
    hours: Object.fromEntries(DAYS.map((d) => [d, {
      closed: form.elements[`closed_${d}`].checked,
      ...Object.fromEntries(['o1', 'c1', 'o2', 'c2'].map((k) => [k, form.elements[`${k}_${d}`].value])),
    }])),
    starts: val(form, 'starts_at'), expires: val(form, 'expires_at'), scopeIssue: scopeIssue(),
    status: val(form, 'status'), consent: $('#consent').checked,
  });
  const marks = mistakeMarks(form);

  const scopeIssue = () => scopeProblem({
    featured: $('#is_featured').checked, scope: $('#featured_scope').value, hasProvince: place?.hasProvince, city: place?.name,
  });
  const warn = (hint, text) => { hint.textContent = text; hint.classList.toggle('notice', !!text); };
  const featureHint = () => {
    const pkg = pkgs.find((k) => String(k.id) === val(form, 'package_id'));
    $('#featured_scope').disabled = !$('#is_featured').checked;
    $('#featured_scope option[value="province"]').disabled = place?.hasProvince === false;
    warn($('#scope-hint'), scopeIssue());
    warn($('#feat-hint'), {
      missing: `The ${pkg?.name} package includes a boost, but this box is not ticked, so the listing gets none. Tick it and choose where.`,
      extra: `The ${pkg?.name} package does not include a boost.`,
    }[packageGap({ pkg, featured: $('#is_featured').checked })] || '');
    refresh();
  };
  // The short summary on each part, so a closed part still says what is in it (and warns)
  const showNotes = () => {
    const note = (key, text, tone = '') => {
      const n = el.querySelector(`[data-note="${key}"]`);
      const wrong = el.querySelectorAll(`#part-${key} [aria-invalid="true"]`).length;
      if (wrong) { text = `${wrong} to fix`; tone = 'expired'; }
      n.textContent = text;
      n.className = `part__note${tone ? ` pill pill-${tone}` : ''}`;
    };
    note('details', townChosen() ? place.name : 'Town not chosen yet');
    const filled = ['phone', 'messenger', 'whatsapp', 'email', 'facebook_url', 'website_url'].filter((k) => val(form, k)).length;
    note('contact', filled ? `${filled} of 6 filled in` : 'None yet');
    const days = DAYS.filter((d) => !form.elements[`closed_${d}`].checked && form.elements[`o1_${d}`].value && form.elements[`c1_${d}`].value).length;
    note('hours', days === 7 ? 'Open every day' : days ? `Open ${days} day${days === 1 ? '' : 's'} a week` : 'Not set');
    const items = prices.read()?.length || 0;
    const over = val(form, 'notice') && val(form, 'notice_until') && val(form, 'notice_until') < today;
    if (over) note('prices', 'Notice has ended', 'expiring');
    else note('prices', [items && `${items} price${items === 1 ? '' : 's'}`, val(form, 'notice') && 'notice on'].filter(Boolean).join(', ') || 'None');
    $('#spot-clear').hidden = !val(form, 'latitude') && !val(form, 'longitude');
    $('#spot-pick span').textContent = val(form, 'latitude') ? 'Move the pin' : 'Pick on the map';
    const pkg = pkgs.find((k) => String(k.id) === val(form, 'package_id'));
    const gap = packageGap({ pkg, featured: $('#is_featured').checked });
    if (scopeIssue() || gap === 'missing') note('package', 'Check Featured', 'expiring');
    else note('package', [pkg?.name || 'No package yet', val(form, 'expires_at') && `ends ${fmtDate(val(form, 'expires_at'))}`].filter(Boolean).join(', '));
    note('owner', $('#consent').checked ? 'Owner agreed' : 'No consent yet', $('#consent').checked ? 'live' : 'expiring');
  };
  /** "Still missing: photos, opening hours": each one opens the part where you add it. */
  let lacks = '';
  const showMissing = () => {
    if (!b) return;
    const keys = missingInfo({ ...readRecord(), photos: photos ? photos.length : 1 });   // not known yet: say nothing
    if (keys.join() === lacks) return;
    lacks = keys.join();
    $('#missing').hidden = !keys.length;
    mount($('#missing'), html`<span>${icon('list-checks')}<strong>Still missing</strong></span>${keys.map((k) => html`
      <button type="button" class="btn btn-small" data-go="${k}">${MISSING[k][0][0].toUpperCase()}${MISSING[k][0].slice(1)}</button>`)}`);
  };
  $('#missing')?.addEventListener('click', (e) => {
    const key = e.target.closest('[data-go]')?.dataset.go;
    if (!key) return;
    openPart(el, MISSING[key][1]);
    const field = $({ map: '#spot-pick', about: '#short_description', contact: '#phone', hours: '[name="closed_mon"]', photos: '#photo-input' }[key]);
    field?.scrollIntoView({ block: 'center' });
    field?.focus({ preventScroll: true });
  });
  /** After every change: a mistake that is fixed loses its red message, and the summaries follow. */
  const refresh = () => { marks.keep(findMistakes(typed())); showNotes(); showMissing(); };
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  el.querySelectorAll('[data-next]').forEach((btn) => btn.addEventListener('click', () => {
    btn.closest('details').open = false;
    openPart(el, btn.dataset.next)?.querySelector('summary').focus({ preventScroll: true });
  }));

  $('#is_featured').addEventListener('change', featureHint);
  $('#featured_scope').addEventListener('change', featureHint);
  $('#package_id').addEventListener('change', () => {
    featureHint();
    if (!b) {
      const pkg = pkgs.find((k) => String(k.id) === val(form, 'package_id'));
      if (pkg) $('#expires_at').value = addMonths(val(form, 'starts_at') || today, pkg.duration_months);
    }
  });
  $('#consent').addEventListener('change', (e) => { if (e.target.checked && !$('#consent_date').value) $('#consent_date').value = today; });
  $('#copy-mon').addEventListener('click', () => {
    for (const d of DAYS.slice(1)) {
      form.elements[`closed_${d}`].checked = form.elements.closed_mon.checked;
      for (const k of ['o1', 'c1', 'o2', 'c2']) form.elements[`${k}_${d}`].value = form.elements[`${k}_mon`].value;
    }
    refresh();
    toast('Copied Monday to all days. Adjust Saturday/Sunday if needed.');
  });
  featureHint();

  /** Shows every mistake in red under its field, opens the parts they are in, and goes to the first one. */
  const showMistakes = (list, lead) => {
    marks.show(list);
    showNotes();
    for (const [field] of list) {
      for (let d = $(field).closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    }
    toast(list.length === 1 ? `${lead} ${list[0][1]}` : `${lead} Fix the ${list.length} things marked in red.`, 'error');
    const first = $(list[0][0]);
    first.scrollIntoView({ block: 'center' });
    first.focus({ preventScroll: true });
  };
  const openParts = () => [...el.querySelectorAll('.part[open]')].map((d) => d.id.replace('part-', ''));
  /** While saving and drawing the page again nobody can type: that typing would be lost. */
  const lock = (on) => el.querySelectorAll('#biz, #part-photos').forEach((x) => { x.inert = on; });
  const redraw = async () => {
    lock(true);
    try { await edit(el, { params, open: openParts() }); } catch (err) { lock(false); toast(err.message, 'error'); }
  };

  /** The public fields as they are in the form now. */
  function readRecord() {
    const lat = val(form, 'latitude'); const lng = val(form, 'longitude');
    return {
      name: val(form, 'name'), slug: slugNow(), category_id: Number(val(form, 'category_id')), location_id: place?.id,
      address: nul(val(form, 'address')), short_description: nul(val(form, 'short_description')),
      description: nul(val(form, 'description')),
      tags: val(form, 'tags').split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 25),
      phone: nul(val(form, 'phone')), messenger: nul(val(form, 'messenger')), whatsapp: nul(val(form, 'whatsapp')),
      email: nul(val(form, 'email')), facebook_url: nul(val(form, 'facebook_url')), website_url: nul(val(form, 'website_url')),
      latitude: lat ? Number(lat) : null, longitude: lng ? Number(lng) : null,
      hours: readHours(form), price_list: prices.read(),
      notice: nul(val(form, 'notice')), notice_until: val(form, 'notice') ? nul(val(form, 'notice_until')) : null, package_id: Number(val(form, 'package_id')) || null,
      is_featured: $('#is_featured').checked, featured_scope: $('#is_featured').checked ? val(form, 'featured_scope') : null,
      status: val(form, 'status'), starts_at: nul(val(form, 'starts_at')), expires_at: nul(val(form, 'expires_at')),
    };
  }

  /** Saves the form. Resolves true when it is saved. */
  async function save() {
    takenSlug = '';   // ask the database again: the address may be free by now
    const mistakes = findMistakes(typed());
    if (mistakes.length) { showMistakes(mistakes, 'Not saved.'); return false; }
    const record = readRecord();
    const privRecord = {
      owner_name: nul(val(form, 'owner_name')), owner_phone: nul(val(form, 'owner_phone')),
      owner_messenger: nul(val(form, 'owner_messenger')), owner_email: nul(val(form, 'owner_email')),
      notes: nul(val(form, 'notes')), consent_to_publish: $('#consent').checked, consent_date: nul(val(form, 'consent_date')),
    };
    const btn = $('#save');
    const saving = (on) => { busy(btn, on); lock(on); };
    saving(true);
    try {
      if (record.featured_scope === 'province' && place.hasProvince !== true) {
        place.hasProvince = await cityHasProvince(place.id);
        featureHint();
        if (scopeIssue()) { saving(false); showMistakes(findMistakes(typed()), 'Not saved.'); return false; }
      }
      // Photo descriptions save on their own; one that failed before is tried again here
      for (const input of el.querySelectorAll('[data-alt]')) if (input.value !== input.defaultValue) await saveAlt(input);
      let saved;
      if (b) saved = await must(sb.from('businesses').update(record).eq('id', b.id).select('id').single());
      else saved = await must(sb.from('businesses').insert(record).select('id').single());
      await must(sb.from('business_private').upsert({ business_id: saved.id, ...privRecord }));
      forgetUnsaved();
      window.dispatchEvent(new Event('kb:changed'));
      toast(b ? 'Saved.' : 'Listing created. Now add photos below.');
      if (b) { await redraw(); busy(btn, false); } else location.hash = `#/listings/${saved.id}?part=photos`;
      return true;
    } catch (err) {
      saving(false);
      if (err.code === '23505') takenSlug = record.slug;
      const list = takenSlug ? findMistakes(typed()) : [];
      if (list.length) showMistakes(list, 'Not saved.'); else toast(err.message, 'error');
      return false;
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); save(); });

  // Preview: the link opens a new tab, which draws the page from what is put in storage here
  $('#preview').addEventListener('click', (e) => {
    const missing = findMistakes(typed()).filter(([field]) => PREVIEW_NEEDS.includes(field));
    if (missing.length) { e.preventDefault(); showMistakes(missing, 'No preview yet.'); return; }
    if (!photos) { e.preventDefault(); toast(photos === null ? 'The photos are still loading. Try again in a moment.'
      : 'No preview yet: the photos could not be loaded. Press "Try again" in the Photos part first.', photos === null ? undefined : 'error'); return; }
    const withText = photos.map((ph) => ({ ...ph, alt_text: el.querySelector(`[data-alt="${ph.id}"]`)?.value.trim() || null }));
    const record = readRecord();
    const category = cats.find((c) => c.id === record.category_id);
    try { localStorage.setItem(PREVIEW_KEY, JSON.stringify(previewData({ id: b?.id, record, category, place, photos: withText, sample: b?.is_sample, today }))); }
    catch { e.preventDefault(); toast('Your browser blocked the preview. Allow this site to store data, then try again.', 'error'); }
  });

  // Also watched: the town, the prices, and a photo description that is still being typed (it saves when you leave the field)
  watchForm(form, () => `${place?.id ?? ''} ${town.input.value} ${JSON.stringify(prices.rows().filter((r) => r.name || r.price).map((r) => [r.name, r.price]))} ${prices.waiting()} ${[...el.querySelectorAll('[data-alt]')].some((i) => i.value !== i.defaultValue)}`);
  if (!b) return;

  $('#renew').addEventListener('click', async () => {
    if (hasUnsaved()) {
      const choice = await confirmDialog({
        title: 'Save your changes first?', body: 'After renewing, this page loads again. What you typed since the last save would be lost.',
        cancelLabel: 'Keep editing', extraLabel: 'Renew without saving', confirmLabel: 'Save, then renew',
      });
      if (!choice) return;
      if (choice === 'confirm') { if (await save()) $('#renew')?.click(); return; }
    }
    if (await openRenew(b)) { forgetUnsaved(); redraw(); }
  });

  $('#delete').addEventListener('click', async () => {
    const choice = await confirmDialog({
      title: `Delete "${b.name}"?`,
      body: html`<p>Hiding is usually better: the listing disappears from the site but you keep its details and payment history, and you can show it again later.</p>
        <p>Deleting removes the listing, its photos and private details for good. Payments stay in the log.</p>
        ${hasUnsaved() ? html`<p class="notice">What you typed since the last save will be lost either way.</p>` : ''}`,
      extraLabel: 'Hide instead', confirmLabel: 'Delete permanently', danger: true, requireText: 'DELETE',
    });
    try {
      if (choice === 'extra') {
        await mustChange(sb.from('businesses').update({ status: 'hidden' }).eq('id', b.id));
        forgetUnsaved();
        window.dispatchEvent(new Event('kb:changed'));
        toast('Listing hidden.');
        redraw();
      } else if (choice === 'confirm') {
        const photos = await must(sb.from('business_photos').select('storage_path,thumb_path').eq('business_id', b.id));
        await removePhotoFiles(photos.flatMap((ph) => [ph.storage_path, ph.thumb_path]));
        await mustChange(sb.from('businesses').delete().eq('id', b.id));
        forgetUnsaved();
        toast('Listing deleted.');
        location.hash = '#/listings';
      }
    } catch (err) { toast(err.message, 'error'); }
  });

  const noteVisits = (text) => { el.querySelector('[data-note="visits"]').textContent = text; };
  visitsPanel($('#visits'), b, noteVisits);
  await photosManager($('#photos'), b, pkgs, (text, list) => {
    photos = list;
    el.querySelector('[data-note="photos"]').textContent = text;
    showMissing();
  });
  if (!open && query?.get('part') === 'photos' && el.isConnected) {   // just created: photos are the next step
    $('#part-details').open = false;
    openPart(el, 'photos', { scroll: false });
  }
}

async function saveAlt(input) {
  const before = input.defaultValue;
  input.defaultValue = input.value;   // on its way: no longer unsaved typing
  try { await mustChange(sb.from('business_photos').update({ alt_text: input.value.trim() || null }).eq('id', input.dataset.alt)); }
  catch (err) { input.defaultValue = before; throw err; }
}

/** Uploads a prepared photo; gives back the columns of its row. If it fails halfway, nothing is left behind. */
async function uploadPhoto(businessId, prepared) {
  const key = crypto.randomUUID();
  const paths = [`${businessId}/${key}.${prepared.ext}`, `${businessId}/${key}-thumb.${prepared.ext}`];
  const bucket = sb.storage.from(config.supabase.photoBucket);
  try {
    for (const [i, { blob }] of [prepared.large, prepared.thumb].entries()) {
      const { error } = await bucket.upload(paths[i], blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
      if (error) throw new Error(error.message);
    }
  } catch (err) { await removePhotoFiles(paths).catch(() => {}); throw err; }
  return { storage_path: paths[0], thumb_path: paths[1], width: prepared.large.width, height: prepared.large.height };
}

// Photos added or cropped since this page was opened: photo id -> { file: the picture as it was, cut: how it is
// cropped now (crop.js), path: the saved file this belongs to }. Cropping again starts from that, not from the
// smaller saved copy: the result stays sharp, and a crop can be undone.
const originals = new Map();

// The photo list on the screen. Saving draws the page again, so an upload that is still running then ends in a new list.
let shown = null;   // { id, load }

/** onCount(text for the closed part, the photos; false when they could not be loaded). */
async function photosManager(box, b, pkgs, onCount) {
  const mine = { id: b.id, load: () => photosManager(box, b, pkgs, onCount) };
  shown = mine;
  let fresh; let photos;
  try {
    fresh = await must(sb.from('businesses').select('package_id').eq('id', b.id).single());
    photos = await must(sb.from('business_photos').select('*').eq('business_id', b.id).order('sort_order').order('created_at'));
  } catch (err) {
    if (shown !== mine) return;
    mount(box, html`${errorBox(err)}<p><button type="button" class="btn">Try again</button></p>`);
    box.querySelector('button').addEventListener('click', mine.load);
    onCount('Not loaded', false);
    return;
  }
  if (shown !== mine) return;   // a newer list is on its way
  const pkg = pkgs.find((k) => k.id === fresh.package_id);
  const limit = pkg ? pkg.photo_limit : 1;
  const left = Math.max(0, limit - photos.length);
  const typing = [...box.querySelectorAll('[data-alt]')].filter((i) => i.value !== i.defaultValue);   // while photos were uploading

  mount(box, html`
    <p class="part__who">${photos.length} of ${limit} allowed by the ${pkg?.name || 'current'} package. The first photo is the cover.${photos.length > 1 ? ' Drag the dots to change the order.' : ''} Big photos are made smaller for you.</p>
    ${photos.length ? html`<ul class="photo-list">${photos.map((ph, i) => html`<li class="photo-item">
      <div class="photo-side">
        <img src="${photoUrl(ph.thumb_path || ph.storage_path)}" alt="" width="160" height="107" loading="lazy" draggable="false">
        ${i === 0 ? html`<span class="tag photo-cover">Cover</span>` : ''}
        ${photos.length > 1 ? html`<span class="photo-grip" data-grip aria-hidden="true" title="Drag to change the order">${icon('grip')}</span>` : ''}
      </div>
      <div class="photo-meta">
        <label class="field-label small" for="alt-${ph.id}">Description (for blind users and Google)</label>
        <input class="input" id="alt-${ph.id}" data-alt="${ph.id}" maxlength="200" value="${ph.alt_text || ''}" placeholder="e.g. Front of the store">
        <div class="photo-buttons">
          <button type="button" class="btn btn-ghost btn-small" data-move="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move photo ${i + 1} up">↑</button>
          <button type="button" class="btn btn-ghost btn-small" data-move="${i}" data-dir="1" ${i === photos.length - 1 ? 'disabled' : ''} aria-label="Move photo ${i + 1} down">↓</button>
          ${i > 0 ? html`<button type="button" class="btn btn-soft btn-small" data-cover="${i}">Make cover<span class="sr-only">: photo ${i + 1}</span></button>` : ''}
          <button type="button" class="btn btn-ghost btn-small" data-crop="${ph.id}">${icon('crop')}Crop or rotate<span class="sr-only"> photo ${i + 1}</span></button>
          <button type="button" class="btn btn-danger btn-small" data-del="${ph.id}">Delete<span class="sr-only"> photo ${i + 1}</span></button>
        </div>
      </div></li>`)}</ul>` : html`<p class="muted">No photos yet.</p>`}
    ${left > 0 ? html`<div class="field">
        <label class="field-label" for="photo-input">Add photos (up to ${left} more)</label>
        <input id="photo-input" type="file" accept="${ACCEPTED.join(',')}" multiple class="input">
        <div id="upload-status" class="small muted" aria-live="polite"></div>
      </div>` : html`<p class="notice">Photo limit reached. Delete a photo or change to a bigger package to add more.</p>`}`);

  for (const old of typing) {
    const input = box.querySelector(`[data-alt="${old.dataset.alt}"]`);
    if (input) input.value = old.value;
  }
  onCount(`${photos.length} of ${limit}`, photos);
  const reload = () => (shown.id === b.id ? shown.load() : null);

  box.querySelectorAll('[data-alt]').forEach((input) => input.addEventListener('change', async () => {
    try { await saveAlt(input); toast('Photo description saved.'); } catch (err) { toast(err.message, 'error'); }
  }));

  /** Puts the photo at place i at place j and saves the new order. focus: what to select in the new list. */
  const list = box.querySelector('.photo-list');
  const reorder = async (i, j, focus) => {
    list.inert = true;   // one change at a time
    try {
      const order = moved(photos, i, j);
      // Wait for all of them, also when one fails: the list is read again right after
      const saves = await Promise.allSettled(order.map((ph, place) => (ph.sort_order === place ? null
        : mustChange(sb.from('business_photos').update({ sort_order: place }).eq('id', ph.id)))));
      const failed = saves.find((s) => s.status === 'rejected');
      if (failed) throw failed.reason;
      toast(j === 0 ? 'Saved. This photo is the cover now.' : i === 0 ? 'Saved. The next photo is the cover now.' : 'New photo order saved.');
    } catch (err) { toast(err.message, 'error'); }
    await reload();   // also after an error: show what is really saved
    // Not when you are already typing somewhere else
    if (focus && document.activeElement === document.body) box.querySelector(focus)?.focus({ preventScroll: true });
  };
  box.querySelectorAll('[data-move]').forEach((btn) => btn.addEventListener('click', () => {
    const i = Number(btn.dataset.move); const j = i + Number(btn.dataset.dir);
    // The same arrow of the same photo; at the end of the list that one is off, so the other arrow
    const dir = j === 0 ? 1 : j === photos.length - 1 ? -1 : btn.dataset.dir;
    reorder(i, j, `[data-move="${j}"][data-dir="${dir}"]`);
  }));
  box.querySelectorAll('[data-cover]').forEach((btn) => btn.addEventListener('click', () => reorder(Number(btn.dataset.cover), 0, '[data-move="0"][data-dir="1"]')));
  if (list && photos.length > 1) makeSortable(list, reorder);

  box.querySelectorAll('[data-del]').forEach((btn) => btn.addEventListener('click', async () => {
    const ph = photos.find((x) => x.id === btn.dataset.del);
    if (await confirmDialog({ title: 'Delete this photo?', body: 'It will be removed from the listing and from storage.', confirmLabel: 'Delete', danger: true }) !== 'confirm') return;
    try {
      await removePhotoFiles([ph.storage_path, ph.thumb_path]);
      await mustChange(sb.from('business_photos').delete().eq('id', ph.id));
      toast('Photo deleted.');
      reload();
    } catch (err) { toast(err.message, 'error'); }
  }));

  box.querySelectorAll('[data-crop]').forEach((btn) => btn.addEventListener('click', async () => {
    const ph = photos.find((x) => x.id === btn.dataset.crop);
    busy(btn, true, 'Opening…');
    try {
      const kept = originals.get(ph.id);
      let file; let cut; let source;
      if (kept?.path === ph.storage_path) {   // (another tab may have changed the photo)
        try { source = await decode(kept.file, 'Photo'); ({ file, cut } = kept); }
        catch { originals.delete(ph.id); }    // the file on this computer was moved or deleted: use the saved copy
      }
      if (!source) {
        const { data, error } = await sb.storage.from(config.supabase.photoBucket).download(ph.storage_path);
        if (error) throw new Error('The photo could not be opened. Check your internet connection, then try again.');
        file = data;
        source = await decode(file, 'Photo');
      }
      const result = await cropDialog(source, cut);
      if (!result) return;
      busy(btn, false); busy(btn, true);
      list.inert = true;
      const files = await uploadPhoto(b.id, await preparePicture(result.canvas));
      try { await mustChange(sb.from('business_photos').update(files).eq('id', ph.id)); }
      catch (err) { await removePhotoFiles([files.storage_path, files.thumb_path]).catch(() => {}); throw err; }
      originals.set(ph.id, { file, cut: result.cut, path: files.storage_path });
      // The new one is in place; the old files are of no use any more
      await removePhotoFiles([ph.storage_path, ph.thumb_path]).catch((err) => console.error(err));
      toast('Photo saved.');
      await reload();
      box.querySelector(`[data-crop="${ph.id}"]`)?.focus({ preventScroll: true });
    } catch (err) { toast(err.message, 'error'); } finally {
      if (btn.isConnected) { mount(btn, html`${icon('crop')}Crop or rotate<span class="sr-only"> photo ${photos.indexOf(ph) + 1}</span>`); btn.disabled = false; list.inert = false;
        if (document.activeElement === document.body) btn.focus({ preventScroll: true });   // it was off while the dialog was open
      }
    }
  }));

  const input = box.querySelector('#photo-input');
  if (!input) return;
  input.addEventListener('change', async () => {
    const files = [...input.files];
    const status = box.querySelector('#upload-status');
    if (files.length > left) toast(`Only ${left} more photo(s) allowed by this package; the extra files were skipped.`, 'error');
    input.disabled = true;
    let order = photos.length ? Math.max(...photos.map((ph) => ph.sort_order)) + 1 : 0;
    let done = 0;
    for (const file of files.slice(0, left)) {
      status.textContent = `Resizing and uploading ${file.name}… (${done + 1} of ${Math.min(files.length, left)})`;
      try {
        const files = await uploadPhoto(b.id, await preparePhoto(file));
        let added;
        try { added = await must(sb.from('business_photos').insert({ business_id: b.id, ...files, sort_order: order }).select('id').single()); }
        catch (err) { await removePhotoFiles([files.storage_path, files.thumb_path]).catch(() => {}); throw err; }
        originals.set(added.id, { file, path: files.storage_path });
        order += 1; done += 1;
      } catch (err) { toast(err.message, 'error'); }
    }
    if (done) toast(`${done} photo(s) added.`);
    reload();
  });
}

