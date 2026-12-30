// What a listing still needs. The same rules as missing_info() in the database (001_schema.sql), which the
// Listings page and the dashboard use; here they follow the form while you type.
import { DAYS } from '../lib/hours.js';

/** key -> [words for a list, where to fix it: the part of the form] */
export const MISSING = {
  photos: ['photos', 'photos'],
  hours: ['opening hours', 'hours'],
  map: ['map location', 'details'],
  about: ['short description', 'details'],
  contact: ['phone or chat', 'contact'],
};

const empty = (v) => v == null || String(v).trim() === '';

/** b: the public fields of a listing, and photos = how many it has. Returns the keys of MISSING, [] when complete. */
export function missingInfo(b) {
  return [
    !b.photos && 'photos',
    !DAYS.some((d) => Array.isArray(b.hours?.[d]) && b.hours[d].length) && 'hours',
    (b.latitude == null || b.longitude == null) && 'map',
    empty(b.short_description) && 'about',
    empty(b.phone) && empty(b.messenger) && empty(b.whatsapp) && 'contact',
  ].filter(Boolean);
}

/** ['photos', 'map'] -> "photos, map location" */
export const missingText = (keys) => keys.map((k) => MISSING[k]?.[0]).filter(Boolean).join(', ');
