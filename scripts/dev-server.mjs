#!/usr/bin/env node
/**
 * Local preview server (no installs needed for the normal mode).
 *
 *   npm run dev    -> serves the site at http://localhost:8788 using YOUR Supabase project
 *                     (fill in public/assets/js/config.js first)
 *   npm run demo   -> serves the site with a built-in sample database, so you can look
 *                     around before creating a Supabase project. Needs `npm install` once.
 *
 * It mimics the live host: clean URLs fall back to index.html, /admin/ serves the admin,
 * and /sitemap.xml, /robots.txt and /b/<slug> run the same Functions as Cloudflare Pages.
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, dirname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const PORT = Number(process.env.PORT || 8788);
const DEMO = process.argv.includes('--demo');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml',
};

// ---------- demo database (PGlite) ----------
let db = null;
if (DEMO) {
  const { createLocalDb } = await import('../tests/support/local-db.mjs');
  process.stdout.write('Loading the demo database (schema + 1,642 places + 20 sample listings)… ');
  db = await createLocalDb();
  console.log('done.');
}

async function asAnon(fn) {
  return db.transaction(async (tx) => {
    await tx.exec("set local role anon; select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true);");
    const r = await fn(tx);
    await tx.rollback();
    return r;
  });
}

const IDENT = /^[a-z_][a-z0-9_]*$/;
// Tiny subset of Supabase's REST API: enough for the public site's reads.
async function demoRest(req, url) {
  const parts = url.pathname.split('/').filter(Boolean); // rest, v1, ...
  if (parts[2] === 'rpc' && req.method === 'POST') {
    const fn = parts[3];
    if (!IDENT.test(fn)) return [400, { message: 'bad function' }];
    const body = await new Promise((ok) => { let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => ok(s)); });
    const args = body ? JSON.parse(body) : {};
    const keys = Object.keys(args).filter((k) => IDENT.test(k));
    const meta = await db.query(`select p.proretset from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                 where n.nspname = 'public' and p.proname = $1 limit 1`, [fn]);
    if (!meta.rows.length) return [404, { message: 'function not found' }];
    const call = `public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})`;
    const sql = meta.rows[0].proretset
      ? `select coalesce(json_agg(t), '[]'::json) as r from ${call} t`
      : `select to_json(${call}) as r`;
    try {
      const res = await asAnon((tx) => tx.query(sql, keys.map((k) => args[k])));
      return [200, res.rows[0].r];
    } catch (err) {
      return [/permission|denied/i.test(err.message) ? 401 : 400, { message: err.message }];
    }
  }
  if (req.method === 'GET' && parts[2] && IDENT.test(parts[2])) {
    const table = parts[2];
    const cols = (url.searchParams.get('select') || '*').split(',').map((c) => c.trim());
    if (!cols.every((c) => c === '*' || IDENT.test(c))) return [400, { message: 'bad select' }];
    const where = []; const vals = [];
    for (const [k, v] of url.searchParams) {
      if (['select', 'order', 'limit'].includes(k)) continue;
      if (!IDENT.test(k)) return [400, { message: 'bad filter' }];
      if (v === 'is.null') where.push(`${k} is null`);
      else if (v === 'eq.true' || v === 'eq.false') where.push(`${k} = ${v === 'eq.true'}`);
      else if (v.startsWith('eq.')) { vals.push(v.slice(3)); where.push(`${k}::text = $${vals.length}`); }
      else return [400, { message: `unsupported filter ${v}` }];
    }
    const order = (url.searchParams.get('order') || '').split(',').filter(Boolean).map((o) => {
      const [c, dir] = o.split('.');
      if (!IDENT.test(c)) throw new Error('bad order');
      return `${c} ${dir === 'desc' ? 'desc' : 'asc'}`;
    });
    const sql = `select coalesce(json_agg(t), '[]'::json) r from (select ${cols.join(', ')} from public.${table}
                 ${where.length ? `where ${where.join(' and ')}` : ''} ${order.length ? `order by ${order.join(', ')}` : ''}) t`;
    try {
      const res = await asAnon((tx) => tx.query(sql, vals));
      return [200, res.rows[0].r];
    } catch (err) {
      return [401, { message: err.message }];
    }
  }
  return [404, { message: 'not found' }];
}

// ---------- Cloudflare Pages Functions, run locally ----------
const FUNCTIONS = [
  { re: /^\/sitemap\.xml$/, file: 'functions/sitemap.xml.js' },
  { re: /^\/robots\.txt$/, file: 'functions/robots.txt.js' },
  { re: /^\/b\/([^/]+)\/?$/, file: 'functions/b/[slug].js', param: 'slug' },
];
const env = {
  ASSETS: { fetch: async () => new Response(await readFile(join(PUBLIC, 'index.html'), 'utf8'), { headers: { 'content-type': 'text/html' } }) },
  ...(DEMO ? { SUPABASE_URL: `http://localhost:${PORT}` } : {}),
};

async function sendFile(res, file, status = 200) {
  const body = await readFile(file);
  res.writeHead(status, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  res.end(body);
}

const isFile = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    if (url.pathname.startsWith('/rest/v1/')) {
      if (!DEMO) { res.writeHead(404); res.end(); return; }
      const [status, body] = await demoRest(req, url);
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
      return;
    }
    for (const f of FUNCTIONS) {
      const m = f.re.exec(url.pathname);
      if (!m) continue;
      const mod = await import(pathToFileURL(join(ROOT, f.file)).href);
      const out = await mod.onRequestGet({ request: new Request(url.href), env, params: f.param ? { [f.param]: decodeURIComponent(m[1]) } : {} });
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    const safe = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    let file = join(PUBLIC, safe);
    if (!file.startsWith(PUBLIC)) { res.writeHead(403); res.end(); return; }
    if (await isFile(file)) return sendFile(res, file);
    if (await isFile(join(file, 'index.html'))) return sendFile(res, join(file, 'index.html'));
    if (await isFile(`${file}.html`)) return sendFile(res, `${file}.html`);
    if (extname(safe)) { res.writeHead(404); res.end('Not found'); return; }
    file = safe.startsWith('admin') ? join(PUBLIC, 'admin', 'index.html') : join(PUBLIC, 'index.html');
    return sendFile(res, file);
  } catch (err) {
    console.error(err);
    res.writeHead(500); res.end('Server error');
  }
}).listen(PORT, () => {
  console.log(`\nKapitBiz ${DEMO ? 'DEMO ' : ''}running at http://localhost:${PORT}`);
  console.log(`Admin dashboard:      http://localhost:${PORT}/admin/`);
  if (DEMO) console.log('Demo mode uses sample data on your computer. The admin needs a real Supabase project.');
  console.log('Press Ctrl+C to stop.\n');
});
