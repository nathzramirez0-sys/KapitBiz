// The ONE card style used for every listing on the site.
import { html } from '../lib/html.js';
import { photoUrl } from '../lib/api.js';
import { placeLabel } from '../lib/format.js';
import { t } from '../i18n/index.js';
import { icon, categoryHue } from './icons.js';

export function businessCard(b) {
  const img = photoUrl(b.thumb_path);
  const place = placeLabel(b.location_name, b.province_name, b.region_name);
  const hue = categoryHue(b.category_name);
  return html`
    <article class="card">
      <a class="card-link" href="/b/${encodeURIComponent(b.slug)}">
        <div class="card-media${img ? '' : ' is-empty'}" style="--h:${hue}">
          ${img
            ? html`<img src="${img}" alt="" loading="lazy" decoding="async" width="480" height="320">`
            : html`<span class="card-placeholder" aria-hidden="true"><span class="card-emoji">${b.category_icon || '🏪'}</span></span>`}
          <div class="card-badges">
            ${b.is_featured ? html`<span class="badge badge-featured">${icon('star')}${t('common.featured')}</span>` : ''}
            ${b.is_sample ? html`<span class="badge badge-sample">${t('common.sample')}</span>` : ''}
          </div>
        </div>
        <div class="card-body">
          <p class="card-cat">${b.category_name}</p>
          <h3 class="card-title">${b.name}</h3>
          ${b.short_description ? html`<p class="card-text">${b.short_description}</p>` : ''}
          ${place ? html`<p class="card-meta">${icon('pin')}<span>${place}</span></p>` : ''}
        </div>
      </a>
    </article>`;
}

export function cardGrid(list) {
  return html`<div class="card-grid">${list.map(businessCard)}</div>`;
}
