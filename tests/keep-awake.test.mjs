// The daily job that keeps the free database from pausing (.github/workflows/keep-supabase-awake.yml).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ping } from '../scripts/keep-awake.mjs';

const answer = (status) => ({ ok: status === 200, status, text: async () => 'why' });
const site = { url: 'https://example.supabase.co', anonKey: 'sb_publishable_x' };

test('it reads one row with the public key', async () => {
  const asked = [];
  await ping(site, { fetch: async (url, o) => { asked.push([url, o]); return answer(200); } });
  assert.equal(asked.length, 1);
  const [url, { method = 'GET', headers }] = asked[0];
  assert.equal(url, 'https://example.supabase.co/rest/v1/categories?select=id&limit=1');
  assert.equal(method, 'GET');
  assert.deepEqual(headers, { apikey: 'sb_publishable_x' });
});

test('the older kind of public key is also sent as a sign-in', async () => {
  let sent;
  await ping({ ...site, anonKey: 'eyJabc' }, { fetch: async (url, { headers }) => { sent = headers; return answer(200); } });
  assert.deepEqual(sent, { apikey: 'eyJabc', authorization: 'Bearer eyJabc' });
});

test('a short hiccup is tried again; a lasting one fails, so that GitHub sends an email', async () => {
  let n = 0;
  await ping(site, { wait: 0, fetch: async () => { n += 1; if (n === 1) throw new TypeError('no connection'); return answer(n === 2 ? 503 : 200); } });
  assert.equal(n, 3);
  n = 0;
  await assert.rejects(ping(site, { wait: 0, fetch: async () => { n += 1; return answer(540); } }), /540/);
  assert.equal(n, 3);
});

test('the job needs no settings on GitHub, cannot change anything there, and runs every day', () => {
  const job = readFileSync(new URL('../.github/workflows/keep-supabase-awake.yml', import.meta.url), 'utf8');
  assert.doesNotMatch(job, /secrets\./);
  assert.match(job, /run: node scripts\/keep-awake\.mjs/);
  assert.match(job, /permissions:\s+contents: read/);
  assert.match(job, /cron: '\d+ \d+ \* \* \*'/);
});
