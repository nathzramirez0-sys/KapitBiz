// Page titles, descriptions, Open Graph tags, canonical links and JSON-LD.
import { config } from '../config.js';
import { t } from '../i18n/index.js';
import { trustedScript } from './trusted.js';

function setMetaTag(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (content == null || content === '') { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

function setLink(rel, href) {
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!href) { el?.remove(); return; }
  if (!el) { el = document.createElement('link'); el.rel = rel; document.head.appendChild(el); }
  el.href = href;
}

export function absoluteUrl(path = location.pathname) {
  return new URL(path, config.site.url.replace(/\/+$/, '') + '/').href;
}

/** The share picture for pages without one of their own (Facebook, Messenger and Viber previews). */
export const DEFAULT_SHARE_IMAGE = { path: '/assets/img/og-default.png', width: 1200, height: 630 };

/**
 * Open Graph image for a page: its own picture (size unknown), or else the default share image
 * with its size and alt text. Pure, so functions/b/[slug].js uses it too; base is the site
 * address (the browser app) or the request origin (the server).
 */
export function shareImage(image, base = config.site.url) {
  if (image) return { url: String(image), width: null, height: null, alt: null };
  const { path, width, height } = DEFAULT_SHARE_IMAGE;
  return {
    url: new URL(path, String(base).replace(/\/+$/, '') + '/').href,
    width, height,
    alt: `${config.brand.name}: ${t('home.heroTitle')} ${t('home.heroTitleAccent')}`,
  };
}

/**
 * setPage({ title, description, path, image, type, jsonLd, noindex })
 * title is the page part; " | KapitBiz" is added unless fullTitle is true.
 */
export function setPage({ title, fullTitle = false, description, path, image, type = 'website', jsonLd = null, noindex = false } = {}) {
  const brand = config.brand.name;
  const docTitle = !title ? t('meta.defaultTitle') : fullTitle ? title : `${title}${t('meta.titleSuffix')}`;
  const desc = description || t('meta.defaultDescription');
  const url = absoluteUrl(path ?? location.pathname + location.search);
  document.title = docTitle;
  setMetaTag('name', 'description', desc);
  setMetaTag('name', 'robots', noindex ? 'noindex, follow' : null);
  setMetaTag('property', 'og:title', docTitle);
  setMetaTag('property', 'og:description', desc);
  setMetaTag('property', 'og:type', type);
  setMetaTag('property', 'og:url', url);
  setMetaTag('property', 'og:site_name', brand);
  setMetaTag('property', 'og:locale', 'en_PH');
  const share = shareImage(image);
  setMetaTag('property', 'og:image', share.url);
  setMetaTag('property', 'og:image:width', share.width);
  setMetaTag('property', 'og:image:height', share.height);
  setMetaTag('property', 'og:image:alt', share.alt);
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setLink('canonical', noindex ? null : url);

  let ld = document.getElementById('ld-json');
  if (jsonLd) {
    if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld-json'; document.head.appendChild(ld); }
    // textContent: never parsed as HTML. A <script>'s text is a Trusted Types sink; the policy
    // takes only valid JSON (trusted.js).
    ld.textContent = trustedScript(JSON.stringify(jsonLd));
  } else {
    ld?.remove();
  }
}
