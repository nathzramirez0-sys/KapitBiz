// Listing cards, used everywhere a business is listed:
//   businessCard(b) -> the big card (.biz-card): photo, or category cover art when there is none
//   resultCard(b)   -> a search result (directory and place lists): the same card, which turns
//                      into a compact row with a thumbnail on phones (see .biz-card--result)
//   rowCard(b)      -> the compact row (.row-card) for "More to discover" / "More to explore"
//   cardGrid(list)  -> a responsive list of result cards
// b is a row from search_businesses / featured_businesses. Every value from the database goes
// through html`` (escaped); the slug in the link is URL-encoded.
import { html } from '../lib/html.js';
import { photoUrl } from '../lib/api.js';
import { placeLabel, distanceText, isNew } from '../lib/format.js';
import { openStatus, formatTime } from '../lib/hours.js';
import { config } from '../config.js';
import { t, td } from '../i18n/index.js';
import { icon } from './icons.js';
import { categoryLook } from './categories.js';
import { heart } from './heart.js';
import { skLine, skBox } from './layout.js';

const bizHref = (b) => `/b/${encodeURIComponent(b.slug)}`;
const lookOf = (b) => categoryLook({ slug: b.category_slug, name: b.category_name });

/** "Closes 9:00 PM", "Opens tomorrow 8:00 AM", "Open 24 hours" — or '' when unknown. */
export function statusDetail(hours) {
  if (!hours) return '';
  const s = openStatus(hours, new Date(), config.site.timeZone);
  if (s.state === 'open') return s.allDay ? t('business.open24') : t('business.closesAt', { time: formatTime(s.closes) });
  if (s.state !== 'closed' || s.opens === null || s.opens === undefined) return '';
  if (s.inDays === 0) return t('business.opensAt', { time: formatTime(s.opens) });
  const day = s.inDays === 1 ? t('business.tomorrow') : t(`business.daysShort.${s.dayKey}`);
  return t('business.opensDayAt', { day, time: formatTime(s.opens) });
}

/**
 * Open now / Closed now pill, worked out in Philippine time from the listing's opening hours.
 * Returns '' when the hours are not known (never guess). glass: the light-on-dark variant.
 * large + detail: the business header version, e.g. "Open now · Closes 9:00 PM".
 */
export function statusPill(hours, { glass = false, large = false, detail = false } = {}) {
  if (!hours) return '';
  const s = openStatus(hours, new Date(), config.site.timeZone);
  if (s.state === 'unknown') return '';
  const open = s.state === 'open';
  const sub = detail ? statusDetail(hours) : '';
  return html`<span class="status ${open ? 'status--open' : 'status--closed'}${glass ? ' status--glass' : ''}${large ? ' status--lg' : ''}">${open ? t('business.openNow') : t('business.closedNow')}${sub
    ? html`<span class="status__sep" aria-hidden="true">·</span><span class="status__sub">${sub}</span>` : ''}</span>`;
}

/** km: only in a "Near me" search. */
const locLine = (place, km = null) => (place
  ? html`<span class="loc">${icon('map-pin')}<span>${place}${km == null ? '' : html` · <strong>${distanceText(km)}</strong>`}</span></span>`
  : '');

/** Added in the last 14 days */
export const newBadge = (b) => (isNew(b.created_at) ? html`<span class="badge badge--new">${t('common.new')}</span>` : '');

function bizCard(b, { result = false } = {}) {
  const look = lookOf(b);
  const img = photoUrl(b.thumb_path);
  const place = placeLabel(b.location_name, b.province_name, b.region_name);
  const badges = [
    b.is_featured ? html`<span class="badge badge--featured">${icon('sparkles')}${t('common.featured')}</span>` : '',
    newBadge(b),
    b.is_sample ? html`<span class="badge badge--glass">${icon('info')}${t('common.sample')}</span>` : '',
  ].filter(Boolean);
  const badgeRow = badges.length ? html`<div class="biz-card__badges">${badges}</div>` : '';
  return html`
    <article class="biz-card${result ? ' biz-card--result' : ''} ${look.tone}">
      ${img
        ? html`<div class="biz-card__media"><img src="${img}" alt="" loading="lazy" decoding="async" width="480" height="300"></div>`
        : html`<div class="biz-card__media cover" aria-hidden="true">${icon(look.icon, 'cover__ghost')}<span class="cover__sticker">${icon(look.icon)}</span></div>`}
      ${result ? '' : badgeRow}
      <div class="biz-card__body">
        ${result ? badgeRow : ''}
        ${b.category_name ? html`<p class="biz-card__cat">${td(b.category_name)}</p>` : ''}
        <h3 class="biz-card__title"><a class="stretched-link" href="${bizHref(b)}">${b.name}</a></h3>
        ${b.short_description ? html`<p class="biz-card__desc">${b.short_description}</p>` : ''}
        <div class="biz-card__foot">${locLine(place, b.km)}${statusPill(b.hours)}</div>
      </div>
      ${heart(b)}
    </article>`;
}

export function businessCard(b) {
  return bizCard(b);
}

/**
 * A search result. Same content as businessCard, but the badges sit inside the body: from 600px
 * they still float over the picture (the card is the positioned box), and on phones the card is
 * a compact row (thumbnail + text) with the badges above the category, on the white surface.
 */
export function resultCard(b) {
  return bizCard(b, { result: true });
}

export function rowCard(b) {
  const look = lookOf(b);
  const place = placeLabel(b.location_name, b.province_name, b.region_name);
  const status = statusPill(b.hours);
  const foot = [
    locLine(place),
    status,
    b.is_featured ? html`<span class="badge badge--featured">${icon('sparkles')}${t('common.featured')}</span>` : '',
    newBadge(b),
    b.is_sample ? html`<span class="badge badge--sample">${icon('info')}${t('common.sample')}</span>` : '',
  ].filter(Boolean);
  return html`
    <article class="row-card">
      <span class="squircle squircle--md ${look.tone}" aria-hidden="true">${icon(look.icon)}</span>
      <div class="row-card__body">
        ${b.category_name ? html`<p class="row-card__cat">${td(b.category_name)}</p>` : ''}
        <h3 class="row-card__title"><a class="stretched-link" href="${bizHref(b)}">${b.name}</a></h3>
        ${b.short_description ? html`<p class="row-card__desc">${b.short_description}</p>` : ''}
        ${foot.length ? html`<div class="row-card__foot">${foot}</div>` : ''}
      </div>
      <span class="row-card__chev" aria-hidden="true">${icon('chevron-right')}</span>
    </article>`;
}

/** The dashed "Open the full directory" tile that ends a row-card list. */
export function directoryRowCard(title, text, href = '/directory') {
  return html`
    <article class="row-card row-card--more">
      <span class="squircle squircle--md tone-brand" aria-hidden="true">${icon('layout-grid')}</span>
      <div class="row-card__body">
        <h3 class="row-card__title"><a class="stretched-link" href="${href}">${title}</a></h3>
        ${text ? html`<p class="row-card__meta">${text}</p>` : ''}
      </div>
      <span class="row-card__chev" aria-hidden="true">${icon('arrow-right')}</span>
    </article>`;
}

// ---- Skeletons (inside layout.js skeleton()): the same boxes as the cards, grey ----

/** Stand-in for businessCard() (homepage featured rail). */
export const businessCardSkeleton = () => html`<div class="biz-card">
  ${skBox('biz-card__media')}
  <div class="biz-card__body">
    ${skLine('biz-card__cat', 40)}${skLine('biz-card__title', 80)}${skLine('biz-card__title sk-phone', 50)}
    <span class="biz-card__desc">${skLine('', 100)}${skLine('', 90)}${skLine('sk-phone', 50)}</span>
    <div class="biz-card__foot">${skLine('loc', 50)}${skBox('sk-pill')}</div>
  </div>
</div>`;

/** Stand-in for rowCard(). */
export const rowCardSkeleton = () => html`<div class="row-card">
  ${skBox('squircle squircle--md')}
  <div class="row-card__body">
    ${skLine('row-card__cat', 40)}${skLine('row-card__title', 90)}${skLine('row-card__title sk-wide', 50)}
    <span class="row-card__desc">${skLine('', 100)}${skLine('', 60)}</span>
    <div class="row-card__foot">${skBox('sk-pill sk-pill--wide')}${skBox('sk-pill')}${skBox('sk-pill')}</div>
  </div>
  ${skBox('row-card__chev')}
</div>`;

/** A list of result cards in the responsive results grid (1 column on phones, 2 from 600px, 3 from 960px). */
export function cardGrid(list) {
  return html`<ul class="list-reset card-grid results-grid">${list.map((b) => html`<li>${resultCard(b)}</li>`)}</ul>`;
}
