/**
 * Cloudflare Pages Function for /b/<slug> (business pages).
 * Facebook, Messenger and Viber link previews do not run JavaScript, so this
 * pre-fills the page title, description, Open Graph image (the first photo, or the default
 * share image /assets/img/og-default.png) and LocalBusiness JSON-LD on the server.
 * The browser app then takes over as usual.
 * If Supabase is unreachable, the normal page is served unchanged.
 */
import { rpc, photoUrl, escapeHtml, safeJson, injectHead, SECURITY_HEADERS } from '../_lib/shared.js';
import { businessTitle, businessDescription, businessJsonLd } from '../../public/assets/js/lib/business-seo.js';
import { config } from '../../public/assets/js/config.js';
import { shareImage } from '../../public/assets/js/lib/seo.js';

export async function onRequestGet({ request, env, params }) {
  const origin = new URL(request.url).origin;
  const shell = await env.ASSETS.fetch(new URL('/', request.url));
  let page = await shell.text();
  let status = 200;
  try {
    const b = await rpc(env, 'get_business', { p_slug: String(params.slug || '') });
    if (b) {
      const url = `${origin}/b/${encodeURIComponent(b.slug)}`;
      const images = (b.photos || []).map((p) => photoUrl(env, p.path)).filter(Boolean);
      const title = businessTitle(b);
      const desc = businessDescription(b);
      // The cover photo, or the default share image when the business has no photos yet
      const share = shareImage(images[0], origin);
      page = injectHead(page, `
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <link rel="canonical" href="${escapeHtml(url)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:type" content="business.business">
  <meta property="og:url" content="${escapeHtml(url)}">
  <meta property="og:site_name" content="${escapeHtml(config.brand.name)}">
  <meta property="og:locale" content="en_PH">
  <meta property="og:image" content="${escapeHtml(share.url)}">${share.width ? `
  <meta property="og:image:width" content="${share.width}">
  <meta property="og:image:height" content="${share.height}">` : ''}${share.alt ? `
  <meta property="og:image:alt" content="${escapeHtml(share.alt)}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json" id="ld-json">${safeJson(businessJsonLd(b, url, images))}</script>`);
    } else {
      status = 404;
      page = page.replace('<!-- seo:end -->', '<meta name="robots" content="noindex">\n  <!-- seo:end -->');
    }
  } catch (err) {
    console.error(err);
  }
  return new Response(page, {
    status,
    headers: { ...SECURITY_HEADERS, 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' },
  });
}
