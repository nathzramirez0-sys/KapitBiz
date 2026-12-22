// index.html lists every script the public site needs to start (modulepreload), so the browser asks for
// them all at once. The list must match what app.js really imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { moduleGraph } from './support/modules.mjs';

const pub = new URL('../public/', import.meta.url);

test('index.html preloads exactly the scripts app.js needs', () => {
  const page = readFileSync(new URL('index.html', pub), 'utf8');
  const listed = [...page.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((m) => m[1]);
  const needed = moduleGraph('/assets/js/app.js', pub);
  assert.ok(needed.length > 10, 'the import finder works');
  assert.deepEqual(needed.filter((f) => !listed.includes(f)), [], 'add these to the list in public/index.html');
  assert.deepEqual(listed.filter((f) => !needed.includes(f)), [], 'remove these from the list in public/index.html');
  assert.equal(new Set(listed).size, listed.length, 'no file twice');
});
