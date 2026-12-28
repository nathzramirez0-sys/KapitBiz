// Tiny translation helper. All public text lives in i18n/<language>.js.
// English is always loaded; another language is fetched only for visitors who chose it (the choice
// is kept in their browser). The admin and the server-made parts (link previews) stay in English.
import { config } from '../config.js';
import { esc } from '../lib/html.js';
import en from './en.js';

/** The languages of the site, in their own words. short: the label of the header button. */
export const LANGUAGES = [
  { code: 'en', name: 'English', short: 'EN' },
  { code: 'fil', name: 'Filipino', short: 'FIL', load: () => import('./fil.js') },
];
const KEY = 'kb-lang';

let dict = en;
export let lang = 'en';
/** Can visitors switch? Not when their browser keeps nothing for us, and not in the admin's Preview
 *  (which never calls loadLanguage): then the language buttons are left out. */
export let canChoose = false;

/** Before the first page is drawn: switch to the visitor's language (else config.site.language).
 *  If its file cannot load, the site stays in English. */
export async function loadLanguage() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); canChoose = true; } catch { /* storage blocked: the default */ }
  const chosen = LANGUAGES.find((l) => l.code === saved) || LANGUAGES.find((l) => l.code === config.site.language);
  if (!chosen?.load) return;
  try {
    dict = (await chosen.load()).default;
    lang = chosen.code;
  } catch (err) { console.error(err); }
}

/** The visitor picks a language: remember it and draw the same page again in it. */
export function chooseLanguage(code) {
  try { localStorage.setItem(KEY, code); } catch { return; }
  location.reload();
}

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

/** A text from the database or config.js (category and package names, features...) in the visitor's
 *  language, when the language file knows it (its `data` list); otherwise the text as it is. */
export function td(text) {
  return Object.prototype.hasOwnProperty.call(dict.data, text) ? dict.data[text] : text;
}
