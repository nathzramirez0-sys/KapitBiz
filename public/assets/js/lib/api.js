/**
 * Read-only client for the public website. It talks to Supabase's REST API with the
 * public anon/publishable key, so Row Level Security limits it to live listings.
 * (The admin dashboard uses the full supabase-js library instead.)
 */
import { config, isConfigured } from '../config.js';

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
/** Demo mode: `npm run demo` serves sample data from your computer until Supabase is set up. */
export const isDemo = !isConfigured() && LOCAL;
const BASE = isDemo ? location.origin : config.supabase.url.replace(/\/+$/, '');

function headers() {
  const key = config.supabase.anonKey;
  const h = { apikey: key, 'Content-Type': 'application/json', Accept: 'application/json' };
  if (key.startsWith('eyJ')) h.Authorization = `Bearer ${key}`; // legacy anon JWT key
  return h;
}

async function request(url, init = {}) {
  if (!isConfigured() && !isDemo) throw new Error('not-configured');
  const res = await fetch(url, { ...init, headers: { ...headers(), ...(init.headers || {}) } });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try { const body = await res.json(); msg = body.message || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return res.status === 204 ? null : res.json();
}

/** Call a database function, e.g. rpc('search_businesses', { p_q: 'lechon' }) */
export function rpc(fn, args = {}, { signal, keepalive = false } = {}) {
  return request(`${BASE}/rest/v1/rpc/${encodeURIComponent(fn)}`, { method: 'POST', body: JSON.stringify(args), signal, keepalive });
}

/** Read a table, e.g. select('categories', 'select=id,name&is_active=eq.true&order=sort_order') */
export function select(table, query, { signal } = {}) {
  return request(`${BASE}/rest/v1/${encodeURIComponent(table)}?${query}`, { method: 'GET', signal });
}

// Small cache for lists that rarely change (categories, regions, provinces).
const memory = new Map();
export async function cached(key, loader, ttlMs = 10 * 60 * 1000) {
  const now = Date.now();
  const hit = memory.get(key);
  if (hit && hit.until > now) return hit.value;
  try {
    const stored = JSON.parse(sessionStorage.getItem(`kb:${key}`) || 'null');
    if (stored && stored.until > now) { memory.set(key, stored); return stored.value; }
  } catch { /* private mode etc. */ }
  const value = await loader();
  const entry = { value, until: now + ttlMs };
  memory.set(key, entry);
  try { sessionStorage.setItem(`kb:${key}`, JSON.stringify(entry)); } catch { /* full */ }
  return value;
}

export const getCategories = () => cached('categories', () =>
  select('categories', 'select=id,name,slug,icon&is_active=eq.true&order=sort_order,name'));
export const getRegions = () => cached('regions', () =>
  select('regions', 'select=id,name,short_name,slug&is_active=eq.true&order=sort_order'));
export const getProvinces = () => cached('provinces', () =>
  select('provinces', 'select=id,name,slug,region_id&is_active=eq.true&order=name'));
export const getPackages = () => cached('packages', () =>
  select('packages', 'select=code,name,description,price_php,period_label,photo_limit,features,is_highlighted,allows_featured&is_active=eq.true&order=sort_order'), 60 * 1000);

export function getCities({ provinceId, regionId } = {}) {
  const filter = provinceId ? `province_id=eq.${Number(provinceId)}`
    : `region_id=eq.${Number(regionId)}&province_id=is.null`;
  return cached(`cities:${filter}`, () =>
    select('locations', `select=id,name,slug,area_slug,type&is_active=eq.true&${filter}&order=name`));
}

/** Public URL of a photo in Supabase Storage. */
export function photoUrl(path) {
  if (!path) return null;
  if (isDemo) return null;
  const clean = String(path).split('/').map(encodeURIComponent).join('/');
  return `${BASE}/storage/v1/object/public/${config.supabase.photoBucket}/${clean}`;
}
