// The Filipino texts (i18n/fil.js) have to match the English ones (i18n/en.js): the same keys, the
// same {placeholders} and the same links, so no page shows a blank, a "{name}" or a dead link.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import en from '../public/assets/js/i18n/en.js';
import fil from '../public/assets/js/i18n/fil.js';
import { config } from '../public/assets/js/config.js';
import { t, td, lang, LANGUAGES, loadLanguage } from '../public/assets/js/i18n/index.js';

/** { 'home.how.0.title': 'Message us', ... } */
const flat = (o, path = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    if (!path && k === 'data') continue;   // filled in by the other languages only
    if (v && typeof v === 'object') flat(v, `${path}${k}.`, out); else out[path + k] = v;
  }
  return out;
};
const EN = flat(en); const FIL = flat(fil);
const found = (text, re) => (String(text).match(re) || []).sort();
const ONLY_FIL = ['pages.englishOnly'];

test('Filipino has exactly the keys of English, and no empty text', () => {
  assert.deepEqual(Object.keys(EN).filter((k) => !(k in FIL)), [], 'missing in fil.js');
  assert.deepEqual(Object.keys(FIL).filter((k) => !(k in EN)), [], 'not in en.js');
  for (const [k, v] of Object.entries(FIL)) assert.ok(typeof v === 'string' && v.trim(), `fil ${k} is empty`);
  for (const [k, v] of Object.entries(EN)) if (!ONLY_FIL.includes(k)) assert.ok(typeof v === 'string' && v.trim(), `en ${k} is empty`);
});

test('every Filipino text has the same placeholders, links and tags as the English one', () => {
  for (const [k, v] of Object.entries(EN)) {
    if (ONLY_FIL.includes(k)) continue;
    // {brand} may be used more or less often; the others carry data
    const vars = (s) => [...new Set(found(s, /\{\w+\}/g))].filter((p) => p !== '{brand}');
    assert.deepEqual(vars(FIL[k]), vars(v), `placeholders of ${k}`);
    assert.deepEqual(found(FIL[k], /href="[^"]*"/g), found(v, /href="[^"]*"/g), `links of ${k}`);
    assert.deepEqual(found(FIL[k], /<\/?\w+/g), found(v, /<\/?\w+/g), `tags of ${k}`);
  }
});

test('td(): known database texts are translated, anything else is shown as it is', async () => {
  assert.equal(lang, 'en');
  assert.equal(td('Food and Restaurants'), 'Food and Restaurants', 'English needs no list');
  for (const text of [config.brand.tagline]) assert.ok(text in fil.data, `fil.data misses "${text}"`);
  globalThis.localStorage = { getItem: () => 'fil' };
  try {
    await loadLanguage();
    assert.equal(lang, 'fil');
    assert.equal(t('nav.directory'), 'Direktoryo');
    assert.equal(td('Food and Restaurants'), 'Pagkain at Kainan');
    for (const text of ['Aling Nena’s', 'constructor', '', null, undefined]) assert.equal(td(text), text);
  } finally {
    delete globalThis.localStorage;
  }
  assert.deepEqual(LANGUAGES.map((l) => l.code), ['en', 'fil']);
});

test('Filipino is fetched only when chosen (not part of the files every visitor loads)', () => {
  const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(index.includes('/assets/js/i18n/en.js') && !index.includes('fil.js'));
});
