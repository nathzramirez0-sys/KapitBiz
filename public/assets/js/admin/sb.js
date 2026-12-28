// Supabase client for the admin dashboard (logged-in admin only).
// Uses the same PUBLIC anon/publishable key as the website; what an account may do
// is decided by Row Level Security on the server (only rows in public.admins can write).
import { config, isConfigured } from '../config.js';

export const sb = isConfigured() && window.supabase
  ? window.supabase.createClient(config.supabase.url, config.supabase.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  : null;

const FRIENDLY = {
  23505: 'That value is already used (for example the web address/slug). Please choose another.',
  23503: 'This item is still used by other records, so it cannot be deleted. Deactivate or hide it instead.',
  42501: 'Not allowed. Sign out and sign in again. If that does not help, check that this account is in the admins table.',
  PGRST301: 'Your session expired. Please sign in again.',
};

export function friendlyError(error) {
  if (!error) return new Error('Unknown error');
  const msg = FRIENDLY[error.code] || error.message || String(error);
  const err = new Error(msg);
  err.code = error.code;
  return err;
}

/** Await a supabase-js query and throw a readable error if it failed. */
export async function must(query) {
  const { data, error } = await query;
  if (error) throw friendlyError(error);
  return data;
}

/**
 * Await an update or delete that must change something. A row that the database does not let you change
 * gives no error, it is just not found: then say so, instead of "Saved".
 */
export async function mustChange(query) {
  const rows = await must(query.select('id'));
  if (!rows.length) throw new Error('Nothing was changed. It may be deleted already, or you need to sign in again. Reload the page and try once more.');
  return rows;
}

/** Same, but also returns the total row count (use with { count: 'exact' }). */
export async function mustCount(query) {
  const { data, error, count } = await query;
  if (error) throw friendlyError(error);
  return { data, count };
}

export function photoUrl(path) {
  if (!path) return null;
  return sb.storage.from(config.supabase.photoBucket).getPublicUrl(path).data.publicUrl;
}

export async function removePhotoFiles(paths) {
  const list = paths.filter(Boolean);
  if (!list.length) return;
  const { error } = await sb.storage.from(config.supabase.photoBucket).remove(list);
  if (error) throw friendlyError(error);
}

/** Today's date in Manila as YYYY-MM-DD. */
export function manilaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: config.site.timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function addMonths(iso, months) {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromIso, toIso) {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000);
}

/** Listing state as shown in the admin: Live, Expiring, Scheduled, Expired, Draft, Hidden */
export function listingState(b, today = manilaToday()) {
  if (b.status === 'draft') return { key: 'draft', label: 'Draft' };
  if (b.status === 'hidden') return { key: 'hidden', label: 'Hidden' };
  if (b.expires_at && b.expires_at < today) return { key: 'expired', label: 'Expired' };
  if (b.starts_at && b.starts_at > today) return { key: 'scheduled', label: 'Scheduled' };
  if (b.expires_at && daysBetween(today, b.expires_at) <= 7) return { key: 'expiring', label: 'Expiring' };
  return { key: 'live', label: 'Live' };
}

export function slugify(text) {
  return String(text || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}
