/**
 * /sitemap.xml — generated live from the database.
 * Lists the main pages plus ONLY places and businesses that currently have live
 * listings (sitemap_entries() obeys the same rules as the public site).
 */
import { rpc, escapeXml } from './_lib/shared.js';

const STATIC_PAGES = ['/', '/directory', '/packages', '/contact', '/about', '/faq'];

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  let entries = [];
  try {
    entries = await rpc(env, 'sitemap_entries');
  } catch (err) {
    console.error(err);
  }
  const urls = [
    ...STATIC_PAGES.map((p) => ({ loc: origin + p })),
    ...entries.map((e) => ({ loc: origin + e.path, lastmod: e.lastmod ? String(e.lastmod).slice(0, 10) : null })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${escapeXml(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`;
  return new Response(xml, {
    headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
