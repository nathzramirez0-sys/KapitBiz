import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { icon } from '../public/assets/js/admin/icons.js';

const DIR = new URL('../public/assets/js/admin/', import.meta.url);
const read = (p) => readFileSync(new URL(p, DIR), 'utf8');
const files = [...readdirSync(DIR).filter((f) => f.endsWith('.js')), ...readdirSync(new URL('views/', DIR)).map((f) => `views/${f}`)];

test('admin: every icon used by name exists (icon() stops the page on an unknown name)', () => {
  const names = new Set();
  for (const f of files) {
    const src = read(f);
    for (const m of src.matchAll(/\b(?:icon|kpi|task|emptyBox)\(\s*'([a-z-]+)'/g)) names.add(m[1]);
    for (const m of src.matchAll(/icon\([^)']*\? '([a-z-]+)' : '([a-z-]+)'\)/g)) { names.add(m[1]); names.add(m[2]); }
  }
  for (const m of read('main.js').matchAll(/\['#\/[a-z/]*', '[^']+', '([a-z-]+)'\]/g)) names.add(m[1]);
  for (const m of read('views/edit.js').matchAll(/\['[a-z]+', '[^']+', '([a-z-]+)'\]/g)) names.add(m[1]);
  assert.ok(names.size > 25, `found ${names.size} names`);
  for (const n of names) assert.match(String(icon(n)), /^<svg/, n);
  assert.throws(() => icon('no-such-icon'));
});

test('admin: Renew can open the part of the form that holds the consent box', () => {
  // views/renew.js: document.getElementById('consent').closest('details')
  assert.match(read('views/edit.js'), /part\('owner', html`[\s\S]*id="consent"[\s\S]*?open: isOpen\('owner'\)/);
  assert.match(read('views/renew.js'), /closest\('details'\)\.open = true/);
});
