/**
 * SEO text for a business page. Pure functions (no browser APIs) so the same code
 * runs in the browser AND in the Cloudflare Pages Function that pre-fills the tags
 * for Facebook/Messenger link previews (functions/b/[slug].js).
 */
import { config } from '../config.js';
import { t, td } from '../i18n/index.js';
import { truncate } from './format.js';
import { DAYS, rangesFor } from './hours.js';

const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export function areaName(b) { return b.province?.name || b.region?.name || ''; }

/** "[Business] in [Town], [Province] | KapitBiz" */
export function businessTitle(b) {
  return `${t('business.title', { name: b.name, city: b.location?.name || '', area: areaName(b) })}${t('meta.titleSuffix')}`;
}

export function businessDescription(b) {
  const base = b.short_description || b.description || '';
  const where = [b.location?.name, areaName(b)].filter(Boolean).join(', ');
  const text = t('business.summary', { name: b.name, category: td(b.category?.name) || '', place: where, text: base }).replace(/\s+/g, ' ').trim();
  return truncate(text, 160);
}

const hhmm = (min) => (min >= 1440 ? '23:59' : `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`);

export function businessJsonLd(b, pageUrl, imageUrls = []) {
  const hours = [];
  for (const d of DAYS) {
    for (const [o, c] of rangesFor(b.hours, d)) {
      hours.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: DAY_NAMES[d], opens: hhmm(o), closes: hhmm(c) });
    }
  }
  const sameAs = [b.facebook_url, b.website_url].filter((u) => /^https?:\/\//i.test(u || ''));
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: b.name,
    url: pageUrl,
    description: b.short_description || truncate(b.description || '', 300) || undefined,
    image: imageUrls.length ? imageUrls : undefined,
    telephone: b.phone || undefined,
    email: b.email || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: b.address || undefined,
      addressLocality: b.location?.name,
      addressRegion: areaName(b),
      addressCountry: 'PH',
    },
    geo: b.latitude != null && b.longitude != null
      ? { '@type': 'GeoCoordinates', latitude: Number(b.latitude), longitude: Number(b.longitude) } : undefined,
    openingHoursSpecification: hours.length ? hours : undefined,
    sameAs: sameAs.length ? sameAs : undefined,
    isPartOf: { '@type': 'WebSite', name: config.brand.name, url: config.site.url },
  };
  return JSON.parse(JSON.stringify(ld)); // drops undefined
}
