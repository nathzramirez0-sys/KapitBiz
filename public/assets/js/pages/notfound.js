import { html, mount } from '../lib/html.js';
import { setPage } from '../lib/seo.js';
import { t } from '../i18n/index.js';
import { emptyState } from '../components/layout.js';

export function notFoundPage() {
  setPage({ title: t('notFound.title'), noindex: true });
  mount(document.getElementById('main'), html`<div class="container page">
    ${emptyState(t('notFound.title'), t('notFound.text'), html`<p><a class="btn btn-primary" href="/">${t('notFound.home')}</a></p>`)}
  </div>`);
}
