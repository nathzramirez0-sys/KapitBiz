// Tap targets of the small chips and tags (site.css): they show 36px but take a 44px tap on touch
// screens through an invisible ::after, without overlapping their neighbours. The hit areas
// themselves are checked in a browser (document.elementFromPoint); this guards the CSS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CSS = readFileSync(new URL('../public/assets/css/site.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const TAP = 44;

/** Split the sheet into top-level text and the bodies of "@media <query>" blocks. */
function split(css) {
  const media = []; let top = ''; let i = 0;
  while (i < css.length) {
    const at = css.indexOf('@media', i);
    if (at < 0) { top += css.slice(i); break; }
    top += css.slice(i, at);
    const open = css.indexOf('{', at);
    let depth = 1; let j = open + 1;
    for (; depth; j++) depth += css[j] === '{' ? 1 : css[j] === '}' ? -1 : 0;
    media.push({ query: css.slice(at + 6, open).trim(), body: css.slice(open + 1, j - 1) });
    i = j;
  }
  return { top, media };
}

/** Rules as [selectors[], Map(property -> value)]. */
const rules = (text) => [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => [
  sel.split(',').map((s) => s.trim()).filter(Boolean),
  new Map(body.split(';').map((d) => d.split(/:(.*)/s).map((s) => s.trim())).filter(([k, v]) => k && v)),
]);

const { top, media } = split(CSS);
const topRules = rules(top);
const coarseRules = media.filter((m) => m.query === '(pointer: coarse)').flatMap((m) => rules(m.body));
const decl = (selector, prop, list = topRules) => list.filter(([sels, d]) => sels.includes(selector) && d.has(prop)).map(([, d]) => d.get(prop)).at(-1);
const root = new Map(topRules.filter(([s]) => s.includes(':root')).flatMap(([, d]) => [...d]));
const px = (value) => {
  const v = String(value).split(/\s+/)[0];
  const m = v.match(/^var\((--[\w-]+)\)$/);
  return parseFloat(m ? root.get(m[1]) : v);
};

// Each chip: the rule with its height, and the list that wraps it into rows.
const CHIPS = {
  '.chip-dark': { box: '.chip-dark', list: '.popular__list' },   // home hero, popular searches
  'a.tag': { box: '.tag', list: '.tags' },                       // business services, 404 quick links
  '.dir-chip': { box: '.dir-chip', list: '.dir-active' },        // directory: active filters
  '.dir-clear': { box: '.dir-clear', list: '.dir-active' },      // directory: clear all filters
  '.dir-pop': { box: '.dir-pop', list: '.dir-empty__chips' },    // directory: popular searches when empty
};

test('every chip that widens its tap area with ::after gets the 44px touch size', () => {
  const widened = topRules.filter(([, d]) => d.get('position') === 'absolute' && /^-\d/.test(d.get('inset') || ''))
    .flatMap(([sels]) => sels).filter((s) => s.endsWith('::after'));
  const touch = coarseRules.filter(([, d]) => d.get('height') === `${TAP}px`).flatMap(([sels]) => sels);
  assert.deepEqual([...widened].sort(), Object.keys(CHIPS).map((c) => `${c}::after`).sort());
  for (const s of widened) assert.ok(touch.includes(s), `${s} is missing from the (pointer: coarse) block`);
});

test('the touch area is 44px tall and centred on the chip', () => {
  for (const chip of Object.keys(CHIPS)) {
    const s = `${chip}::after`;
    assert.equal(decl(s, 'inset', coarseRules), '50% 0 auto', s);
    assert.equal(decl(s, 'height', coarseRules), `${TAP}px`, s);
    assert.equal(decl(s, 'margin-top', coarseRules), `-${TAP / 2}px`, s);
    assert.equal(decl(s, 'content'), '""', `${s} exists`);
    assert.equal(decl(s, 'position'), 'absolute', s);
    assert.equal(decl(chip, 'position'), 'relative', `${chip} holds its ::after`);
  }
});

test('neighbouring chips never overlap: half the row gap covers what the 44px adds', () => {
  for (const [chip, { box, list }] of Object.entries(CHIPS)) {
    const height = px(decl(box, 'min-height'));
    const rowGap = px(decl(list, 'row-gap') ?? decl(list, 'gap'));
    assert.ok(height > 0 && rowGap >= 0, `${chip}: ${height}px tall, ${list} gap ${rowGap}px`);
    const reach = Math.max(0, (TAP - height) / 2);   // past the top and the bottom edge
    assert.ok(reach <= rowGap / 2, `${chip}: reaches ${reach}px past its edges, but ${list} rows are ${rowGap}px apart`);
  }
});
