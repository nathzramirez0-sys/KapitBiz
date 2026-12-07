// The ONE card style used for every listing on the site.
import { html } from '../lib/html.js';
import { photoUrl } from '../lib/api.js';
import { placeLabel } from '../lib/format.js';
import { t } from '../i18n/index.js';

export function businessCard(b) {
  const img = photoUrl(b.thumb_path);
  const place = placeLabel(b.location_name, b.province_name, b.region_name);
  return html`
    <article class="card">
      <a class="card-link" href="/b/${encodeURIComponent(b.slug)}">
        <div class="card-media">
          ${img
            ? html`<img src="${img}" alt="" loading="lazy" decoding="async" width="480" height="320">`
            : html`<span class="card-placeholder" aria-hidden="true">${b.category_icon || '🏪'}</span>`}
          <div class="card-badges">
            ${b.is_featured ? html`<span class="badge badge-featured">★ ${t('common.featured')}</span>` : ''}
            ${b.is_sample ? html`<span class="badge badge-sample">${t('common.sample')}</span>` : ''}
          </div>
        </div>
        <div class="card-body">
          <h3 class="card-title">${b.name}</h3>
          <p class="card-meta">${b.category_name}${place ? html` · ${place}` : ''}</p>
          ${b.short_description ? html`<p class="card-text">${b.short_description}</p>` : ''}
        </div>
      </a>
    </article>`;
}

export function cardGrid(list) {
  return html`<div class="card-grid">${list.map(businessCard)}</div>`;
}
