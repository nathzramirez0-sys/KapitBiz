// 404: the shared light page header, a directory search and links back into the site.
import { html, mount } from '../lib/html.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { navigate } from '../lib/router.js';
import { icon } from '../components/icons.js';
import { pageHead } from './info.js';

const LINKS = [
  ['/', 'nav.home', 'house'],
  ['/directory', 'nav.directory', 'layout-grid'],
  ['/packages', 'nav.packages', 'package'],
  ['/contact', 'nav.howItWorks', 'circle-help'],
  ['/faq', 'nav.faq', 'message-square'],
];

export function notFoundPage() {
  setPage({ title: t('notFound.title'), noindex: true });
  const main = document.getElementById('main');
  mount(main, html`
    ${pageHead({ eyebrow: t('notFound.eyebrow'), title: t('notFound.title'), lead: t('notFound.text'), narrow: true })}
    <div class="container page narrow info-body">
      <div class="panel info-404">
        <form class="info-404__search" role="search" id="nf-search" action="/directory" method="get">
          <label class="field-label" for="nf-q">${t('notFound.searchLabel')}</label>
          <div class="info-404__row">
            <input class="input" id="nf-q" name="q" type="search" placeholder="${t('notFound.searchPlaceholder')}" autocomplete="off" enterkeyhint="search">
            <button class="btn btn--primary" type="submit">${icon('search')}${t('common.search')}</button>
          </div>
        </form>
        <p class="info-404__label" id="nf-links">${t('notFound.linksTitle')}</p>
        <ul class="list-reset tags info-404__links" aria-labelledby="nf-links">
          ${LINKS.map(([href, key, ic]) => html`<li><a class="tag" href="${href}">${icon(ic)}${t(key)}</a></li>`)}
        </ul>
      </div>
    </div>`);

  // Stay in the app (the form also works without this, as a normal GET to /directory)
  main.querySelector('#nf-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = main.querySelector('#nf-q').value.trim();
    navigate(q ? `/directory?q=${encodeURIComponent(q)}` : '/directory');
  });
}
