/**
 * Keeps a FREE Supabase project from pausing: reads one category, as any visitor of the site does.
 * GitHub runs it every day (.github/workflows/keep-supabase-awake.yml); by hand: node scripts/keep-awake.mjs
 * The address and the public key come from the site's own config.js, so there is nothing else to set up.
 */
import { pathToFileURL } from 'node:url';
import { config } from '../public/assets/js/config.js';

/** One small read. Tries three times, then fails with the reason. */
export async function ping({ url, anonKey }, { fetch = globalThis.fetch, tries = 3, wait = 20_000 } = {}) {
  const headers = { apikey: anonKey, ...(anonKey.startsWith('eyJ') && { authorization: `Bearer ${anonKey}` }) };
  for (let n = 1; ; n += 1) {
    try {
      const res = await fetch(`${url}/rest/v1/categories?select=id&limit=1`, { headers, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`Supabase answered HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      return;
    } catch (err) {
      if (n >= tries) throw err;
      console.log(`Try ${n} did not work (${err.message}). Trying again.`);
      await new Promise((done) => { setTimeout(done, wait); });
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await ping(config.supabase);
  console.log('Supabase answered. It is awake.');
}
