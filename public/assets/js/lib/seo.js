// Page titles, descriptions, Open Graph tags, canonical links and JSON-LD.
import { config } from '../config.js';
import { t } from '../i18n/index.js';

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
  setMetaTag('property', 'og:image', image || null);
  setMetaTag('name', 'twitter:card', image ? 'summary_large_image' : 'summary');
  setLink('canonical', noindex ? null : url);

  let ld = document.getElementById('ld-json');
  if (jsonLd) {
    if (!ld) { ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'ld-json'; document.head.appendChild(ld); }
    ld.textContent = JSON.stringify(jsonLd); // textContent: never parsed as HTML
  } else {
    ld?.remove();
  }
}
