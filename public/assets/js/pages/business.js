import { html, mount, safeUrl } from '../lib/html.js';
import { rpc, photoUrl } from '../lib/api.js';
import { setPage, absoluteUrl } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { telHref, whatsappHref, messengerHref, mailHref, mapHref } from '../lib/format.js';
import { DAYS, rangesFor, formatRanges, formatTime, openStatus, hasHours, manilaNow } from '../lib/hours.js';
import { businessTitle, businessDescription, businessJsonLd, areaName } from '../lib/business-seo.js';
import { breadcrumb, errorState, loading, emptyState } from '../components/layout.js';
import { config } from '../config.js';

function statusBadge(hours) {
  const s = openStatus(hours, new Date(), config.site.timeZone);
  if (s.state === 'unknown') return '';
  if (s.state === 'open') {
    const detail = s.allDay ? t('business.open24') : t('business.closesAt', { time: formatTime(s.closes) });
    return html`<span class="status status-open"><span class="dot" aria-hidden="true"></span>${t('business.openNow')}<span class="status-detail"> · ${detail}</span></span>`;
  }
  let detail = '';
  if (s.opens !== null) {
    detail = s.inDays === 0 ? t('business.opensAt', { time: formatTime(s.opens) })
      : t('business.opensDayAt', { day: s.inDays === 1 ? t('business.tomorrow') : t(`business.daysShort.${s.dayKey}`), time: formatTime(s.opens) });
  }
  return html`<span class="status status-closed"><span class="dot" aria-hidden="true"></span>${t('business.closedNow')}${detail ? html`<span class="status-detail"> · ${detail}</span>` : ''}</span>`;
}

function hoursTable(hours) {
  const today = DAYS[manilaNow(new Date(), config.site.timeZone).dayIndex];
  return html`<table class="hours-table">
    <caption class="sr-only">${t('business.hoursTitle')}</caption>
    <tbody>${DAYS.map((d) => {
      const ranges = rangesFor(hours, d);
      return html`<tr class="${d === today ? 'is-today' : ''}">
        <th scope="row">${t(`business.days.${d}`)}${d === today ? html` <span class="today-tag">${t('business.today')}</span>` : ''}</th>
        <td>${ranges.length ? formatRanges(ranges).map((r) => (r === '24h' ? t('business.open24') : r)).join(', ') : t('business.closed')}</td>
      </tr>`;
    })}</tbody></table>
    ${hours.note ? html`<p class="muted small">${hours.note}</p>` : ''}
    <p class="muted small">${t('business.hoursNote')}</p>`;
}

function actionButton(href, label, icon, { external = false, cls = '' } = {}) {
  if (!href) return '';
  return html`<a class="action ${cls}" href="${href}" ${external ? html`target="_blank" rel="noopener nofollow"` : ''}>
    <span class="action-icon" aria-hidden="true">${icon}</span><span>${label}</span></a>`;
}

export async function businessPage({ params, signal }) {
  const main = document.getElementById('main');
  mount(main, html`<div class="container page">${loading()}</div>`);
  let b;
  try {
    b = await rpc('get_business', { p_slug: params.slug }, { signal });
  } catch (err) {
    if (signal.aborted) return;
    console.error(err);
    mount(main, html`<div class="container page">${errorState('biz-retry')}</div>`);
    main.querySelector('#biz-retry').addEventListener('click', () => businessPage({ params, signal }));
    return;
  }
  if (signal.aborted) return;
  if (!b) {
    setPage({ title: t('business.notFoundTitle'), noindex: true });
    mount(main, html`<div class="container page">${emptyState(t('business.notFoundTitle'), t('business.notFoundText'),
      html`<p><a class="btn" href="/directory">${t('common.backToDirectory')}</a></p>`)}</div>`);
    return;
  }

  const path = `/b/${b.slug}`;
  const area = areaName(b);
  const areaSlug = b.location.area_slug;
  const photos = (b.photos || []).map((p) => ({ ...p, url: photoUrl(p.path), thumbUrl: photoUrl(p.thumb || p.path) })).filter((p) => p.url);
  setPage({
    title: businessTitle(b), fullTitle: true, description: businessDescription(b), path,
    image: photos[0]?.url, type: 'business.business',
    jsonLd: businessJsonLd(b, absoluteUrl(path), photos.map((p) => p.url)),
  });

  const website = safeUrl(b.website_url);
  const facebook = safeUrl(b.facebook_url);
  const showHours = hasHours(b.hours);

  mount(main, html`
    <article class="container page business">
      ${breadcrumb([
        { label: t('nav.home'), href: '/' },
        { label: area, href: `/${areaSlug}` },
        { label: b.location.name, href: `/${areaSlug}/${b.location.slug}` },
        { label: b.category.name, href: `/${areaSlug}/${b.location.slug}/${b.category.slug}` },
        { label: b.name },
      ])}
      ${b.is_sample ? html`<p class="notice">${t('business.sampleNote')}</p>` : ''}

      ${photos.length ? html`
        <div class="gallery" tabindex="0" role="region" aria-label="${t('business.photosTitle')}">
          ${photos.map((p, i) => html`<a class="gallery-item" href="${p.url}" target="_blank" rel="noopener">
            <img src="${p.url}" alt="${p.alt || t('a11y.photoNumber', { n: i + 1, total: photos.length })}"
              ${i === 0 ? html`fetchpriority="high"` : html`loading="lazy"`} decoding="async"
              width="${p.width || 1200}" height="${p.height || 800}"></a>`)}
        </div>
        ${photos.length > 1 ? html`<p class="muted small gallery-hint">${t('business.swipeHint', { count: photos.length })}</p>` : ''}` : ''}

      <header class="business-head">
        <p class="business-category"><a href="/${areaSlug}/${b.location.slug}/${b.category.slug}">${b.category.icon ? html`<span aria-hidden="true">${b.category.icon}</span> ` : ''}${b.category.name}</a>
          ${b.is_featured ? html` <span class="badge badge-featured">★ ${t('common.featured')}</span>` : ''}</p>
        <h1>${b.name}</h1>
        <p class="business-place"><a href="/${areaSlug}/${b.location.slug}">${b.location.name}</a>, <a href="/${areaSlug}">${area}</a></p>
        ${showHours ? html`<p>${statusBadge(b.hours)}</p>` : ''}
      </header>

      <div class="actions" role="group" aria-label="${t('business.contactTitle')}">
        ${actionButton(telHref(b.phone), t('business.call'), '📞', { cls: 'action-primary' })}
        ${actionButton(messengerHref(b.messenger), t('business.messenger'), '💬', { external: true })}
        ${actionButton(whatsappHref(b.whatsapp), t('business.whatsapp'), '🟢', { external: true })}
        ${actionButton(facebook, t('business.facebook'), 'ⓕ', { external: true })}
        ${actionButton(website, t('business.website'), '🌐', { external: true })}
        ${actionButton(mailHref(b.email), t('business.email'), '✉️')}
        ${actionButton(mapHref(b), t('business.map'), '📍', { external: true })}
        <button class="action" type="button" id="share-btn"><span class="action-icon" aria-hidden="true">↗</span><span>${t('business.share')}</span></button>
      </div>

      <div class="business-grid">
        <div>
          ${b.short_description || b.description ? html`<section class="panel">
            <h2>${t('business.aboutTitle')}</h2>
            ${b.short_description ? html`<p class="lead">${b.short_description}</p>` : ''}
            ${b.description ? html`<p class="prewrap">${b.description}</p>` : ''}
          </section>` : ''}
          ${b.tags?.length ? html`<section class="panel">
            <h2>${t('business.servicesTitle')}</h2>
            <ul class="chip-list">${b.tags.map((tag) => html`<li><a class="chip" href="/directory?q=${encodeURIComponent(tag)}">${tag}</a></li>`)}</ul>
          </section>` : ''}
        </div>
        <aside>
          <section class="panel">
            <h2>${t('business.addressTitle')}</h2>
            <p>${b.address ? html`${b.address}<br>` : ''}${b.location.name}, ${area}</p>
            <p><a href="${mapHref(b)}" target="_blank" rel="noopener">${t('business.map')} →</a></p>
          </section>
          ${showHours ? html`<section class="panel"><h2>${t('business.hoursTitle')}</h2>${hoursTable(b.hours)}</section>` : ''}
          <p class="muted small">${t('business.ownerNote')} <a href="/contact">${t('nav.howItWorks')}</a></p>
        </aside>
      </div>
    </article>`);

  main.querySelector('#share-btn').addEventListener('click', async (e) => {
    const url = absoluteUrl(path);
    const data = { title: b.name, text: businessDescription(b), url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      e.currentTarget.querySelector('span:last-child').textContent = t('business.copied');
    } catch { /* user cancelled */ }
  });
}
