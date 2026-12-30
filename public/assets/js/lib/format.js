import { config } from '../config.js';
import { safeUrl } from './html.js';
import { t } from '../i18n/index.js';

/** ₱1,499 (no centavos when whole). */
export function peso(amount) {
  const n = Number(amount || 0);
  return new Intl.NumberFormat(config.site.locale, {
    style: 'currency', currency: config.site.currency,
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
  }).format(n);
}

/** A price on a business's price list: a plain number gets the peso sign, anything else ("from ₱500", "ask") stays as typed. */
export function priceText(price) {
  const text = String(price ?? '').trim();
  const n = text.replace(/^(₱|php\.?|p\.?)\s*/i, '').replace(/,(?=\d{3}(\D|$))/g, '');
  return /^\d+(\.\d{1,2})?$/.test(n) ? peso(n) : text;
}

const NEW_DAYS = 14;
/** Was this listing added in the last 14 days? */
export function isNew(createdAt, now = Date.now()) {
  const age = now - Date.parse(createdAt);
  return age > -86400000 && age < NEW_DAYS * 86400000;   // (a clock that is a little behind is fine)
}

/** "2.4 km away", "38 km away", "Less than 1 km away" */
export function distanceText(km) {
  if (km < 1) return t('common.underKm');
  return t('common.kmAway', { km: km < 10 ? String(Math.round(km * 10) / 10) : Math.round(km).toLocaleString(config.site.locale) });
}

/** Philippine phone number -> international digits, e.g. "0917 123 4567" -> "639171234567". */
export function phDigits(phone) {
  let d = String(phone || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('0')) d = `63${d.slice(1)}`;
  else if (d.length === 10 && d.startsWith('9')) d = `63${d}`;
  return /^\d{7,15}$/.test(d) ? d : null;
}

export function telHref(phone) {
  const d = phDigits(phone);
  return d ? `tel:+${d}` : null;
}

export function whatsappHref(phone) {
  const d = phDigits(phone);
  return d ? `https://wa.me/${d}` : null;
}

/** Messenger value may be a page username ("lolanenas") or a link (m.me / messenger.com / facebook.com). */
export function messengerHref(value) {
  const v = String(value || '').trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v)) {
    const url = safeUrl(v);
    if (!url) return null;
    const host = new URL(url).hostname.replace(/^www\./, '');
    return ['m.me', 'messenger.com', 'facebook.com', 'fb.com', 'm.facebook.com'].includes(host) ? url : null;
  }
  const user = v.replace(/^@/, '').replace(/^(m\.me|facebook\.com)\//i, '');
  return /^[A-Za-z0-9.\-_]{2,100}$/.test(user) ? `https://m.me/${user}` : null;
}

export function mailHref(email) {
  return /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(String(email || '')) ? `mailto:${email}` : null;
}

export function mapHref(b) {
  if (b.latitude != null && b.longitude != null) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.latitude},${b.longitude}`)}`;
  }
  const parts = [b.name, b.address, b.location?.name, b.province?.name || b.region?.name, 'Philippines'].filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`;
}

/** "Cebu City, Cebu" — province, or region when there is none (Metro Manila). */
export function placeLabel(city, province, region) {
  return [city, province || region].filter(Boolean).join(', ');
}

export function truncate(text, max = 155) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}
