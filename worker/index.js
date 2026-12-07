/**
 * Entry point when the site runs as a Cloudflare WORKER (address ends in .workers.dev).
 * It reuses the same handlers as Cloudflare Pages (functions/ folder), so both setups
 * behave the same:
 *   /b/<slug>     business pages with link-preview tags for Facebook/Messenger
 *   /sitemap.xml  live sitemap
 *   /robots.txt   points search engines at the sitemap
 * Everything else is a static file from public/ (see wrangler.jsonc). Only the three
 * paths above run this code; plain files are served directly, which is faster and
 * doesn't count against the free plan's daily Worker request limit.
 */
import { onRequestGet as businessPage } from '../functions/b/[slug].js';
import { onRequestGet as sitemap } from '../functions/sitemap.xml.js';
import { onRequestGet as robots } from '../functions/robots.txt.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'GET' || request.method === 'HEAD') {
      const m = url.pathname.match(/^\/b\/([^/]+)\/?$/);
      if (m) {
        let slug = m[1];
        try { slug = decodeURIComponent(slug); } catch { /* keep as is */ }
        return businessPage({ request, env, params: { slug } });
      }
      if (url.pathname === '/sitemap.xml') return sitemap({ request, env });
      if (url.pathname === '/robots.txt') return robots({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
