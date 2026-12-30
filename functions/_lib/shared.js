// Shared helpers for the Cloudflare Pages Functions (server-side code at the edge).
// They only use the PUBLIC anon/publishable key, exactly like the browser does.
import { config } from '../../public/assets/js/config.js';

export function supabaseEnv(env = {}) {
  return {
    url: (env.SUPABASE_URL || config.supabase.url).replace(/\/+$/, ''),
    key: env.SUPABASE_ANON_KEY || config.supabase.anonKey,
    bucket: config.supabase.photoBucket,
  };
}

export async function rpc(env, fn, args = {}) {
  const { url, key } = supabaseEnv(env);
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
  if (!res.ok) throw new Error(`Supabase ${fn}: HTTP ${res.status}`);
  return res.json();
}

export function photoUrl(env, path) {
  const { url, bucket } = supabaseEnv(env);
  return path ? `${url}/storage/v1/object/public/${bucket}/${String(path).split('/').map(encodeURIComponent).join('/')}` : null;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const escapeXml = escapeHtml;

/** JSON that is safe inside <script type="application/ld+json"> */
export const safeJson = (obj) => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

/** Replace everything between <!-- seo:start --> and <!-- seo:end --> in index.html. */
export function injectHead(page, headHtml) {
  return page.replace(/<!-- seo:start[\s\S]*?<!-- seo:end -->/, headHtml);
}

// Cloudflare does not apply public/_headers to Function responses, so pages served
// by a Function add the same security headers here. Keep in step with the /* block of
// public/_headers (tests/headers.test.mjs checks it).
export const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'DENY',
  'permissions-policy': 'geolocation=(self), camera=(), microphone=(), payment=()',
  'strict-transport-security': 'max-age=31536000',
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://*.supabase.co https://tile.openstreetmap.org; connect-src 'self' https://*.supabase.co wss://*.supabase.co; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; require-trusted-types-for 'script'; trusted-types kapitbiz",
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
};
