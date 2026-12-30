// The heart that saves a business (lib/saved.js): on the cards, and as a "Save" button on the business page.
import { html } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { canSave, isSaved, toggleSaved } from '../lib/saved.js';
import { icon } from './icons.js';

export const heart = (b) => canSave() && html`<button class="heart" type="button" data-save="${b.id}" aria-pressed="${isSaved(b.id)}"
  aria-label="${t('saved.save', { name: b.name })}">${icon('heart')}</button>`;

const word = (on) => t(on ? 'saved.on' : 'saved.off');
export const saveAction = (b) => canSave() && html`<li><button class="act" type="button" data-save="${b.id}" aria-pressed="${isSaved(b.id)}">
  ${icon('heart')}<span class="act__label">${word(isSaved(b.id))}</span></button></li>`;

/** One listener for every heart on the site; the same business can be on a page twice. */
export function listenForHearts() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-save]');
    if (!btn) return;
    const on = toggleSaved(btn.dataset.save);
    document.querySelectorAll(`[data-save="${CSS.escape(btn.dataset.save)}"]`).forEach((b) => {
      b.setAttribute('aria-pressed', String(on));
      const label = b.querySelector('.act__label');
      if (label) label.textContent = word(on);
    });
  });
}
