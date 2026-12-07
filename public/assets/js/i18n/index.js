// Tiny translation helper. All public text lives in i18n/<language>.js.
import { config } from '../config.js';
import { esc } from '../lib/html.js';
import en from './en.js';

const LANGS = { en };   // add: import fil from './fil.js'; then { en, fil }
const dict = LANGS[config.site.language] || en;

const lookup = (key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), dict);
const fill = (text, vars, escape) => String(text).replace(/\{(\w+)\}/g, (m, k) => {
  const v = k in vars ? vars[k] : (k === 'brand' ? config.brand.name : k === 'email' ? config.contact.email : undefined);
  if (v === undefined) return m;
  return escape ? esc(v) : String(v);
});

/** Plain text, e.g. t('home.heroTitle') or t('common.listings', { count: 3 }). Escape it before putting it in HTML (html`` does). */
export function t(key, vars = {}) {
  const v = lookup(key);
  if (v === undefined) { console.warn(`[i18n] missing ${key}`); return key; }
  return typeof v === 'string' ? fill(v, vars, false) : v;
}

/** Trusted HTML from the language file with ESCAPED placeholder values. */
export function tHtml(key, vars = {}) {
  const v = lookup(key);
  return v === undefined ? '' : fill(v, vars, true);
}

/** Fills placeholders in a string you already looked up (e.g. FAQ items). */
export function format(text, vars = {}, escape = false) { return fill(text, vars, escape); }

export const lang = config.site.language;
