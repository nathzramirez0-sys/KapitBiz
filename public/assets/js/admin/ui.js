// Small UI helpers for the admin: toasts, dialogs, formatting.
import { html, mount } from '../lib/html.js';
import { peso } from '../lib/format.js';
import { icon } from './icons.js';

export { html, mount, peso, icon };

/**
 * The dark top of a page: title, a short line under it, buttons on the right, and anything that belongs
 * to the top (extra). The rest of the page goes in a <div class="sheet"> right after it.
 */
export function pageHead(title, { lead = '', actions = '', back = '', extra = '' } = {}) {
  return html`<header class="page-head">
    <div class="page-head__row">
      <div class="page-head__text">${back}<h1>${title}</h1>${lead ? html`<p>${lead}</p>` : ''}</div>
      ${actions ? html`<div class="head-actions">${actions}</div>` : ''}
    </div>${extra}</header>`;
}

export const emptyBox = (name, title, text = '') => html`<div class="empty-state"><span class="tile">${icon(name)}</span>
  <p><strong>${title}</strong></p>${text ? html`<p class="muted">${text}</p>` : ''}</div>`;

/** A short row that opens its own form (Categories, Packages). id is the database id; none for a new one. */
export const editRow = ({ id, tile, title, note = '', tags = '', body }) => html`<details class="edit-row" id="row-${id}">
  <summary><span class="tile tile--teal" aria-hidden="true">${tile}</span>
    <span class="edit-row__text"><strong>${title}</strong>${note ? html`<span class="muted small">${note}</span>` : ''}</span>
    ${tags}<span class="edit-row__act">${icon('pencil')}<span>Edit</span></span></summary>
  <div class="edit-row__body">${body}</div></details>`;

/** The "Add" button at the top (#add) shows and hides the empty form (#add-box). */
export function wireAdd(el) {
  const btn = el.querySelector('#add'); const box = el.querySelector('#add-box');
  btn.addEventListener('click', () => {
    box.hidden = !box.hidden;
    btn.setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) box.querySelector('input').focus();
  });
}

export function toast(message, type = 'ok') {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = message;
  box.appendChild(el);
  setTimeout(() => el.remove(), type === 'error' || message.length > 90 ? 8000 : 3500);
}

/**
 * Opens a modal dialog. content is SafeHtml from html``. Returns { dialog, close, done }.
 * done resolves with the value passed to close(value).
 */
export function openDialog(content, { wide = false } = {}) {
  const dialog = document.createElement('dialog');
  dialog.className = `dialog${wide ? ' dialog-wide' : ''}`;
  mount(dialog, content);
  document.body.appendChild(dialog);
  let resolve;
  const done = new Promise((r) => { resolve = r; });
  const close = (value = null) => { dialog.close(); dialog.remove(); resolve(value); };
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
  dialog.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => close(null)));
  dialog.showModal();
  return { dialog, close, done };
}

/**
 * confirmDialog({ title, body, confirmLabel, cancelLabel, danger, extraLabel, requireText })
 * Resolves 'confirm', 'extra' or null.
 */
export function confirmDialog({ title, body = '', confirmLabel = 'OK', cancelLabel = 'Cancel', danger = false, extraLabel = null, requireText = null }) {
  const { dialog, close, done } = openDialog(html`
    <form method="dialog" class="dialog-body">
      <h2>${title}</h2>
      <div>${body}</div>
      ${requireText ? html`<div class="field"><label class="field-label" for="confirm-text">Type <strong>${requireText}</strong> to confirm</label>
        <input id="confirm-text" class="input" autocomplete="off"></div>` : ''}
      <div class="dialog-actions">
        <button type="button" class="btn btn-ghost" data-close>${cancelLabel}</button>
        ${extraLabel ? html`<button type="button" class="btn" data-extra>${extraLabel}</button>` : ''}
        <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm ${requireText ? 'disabled' : ''}>${confirmLabel}</button>
      </div>
    </form>`);
  const ok = dialog.querySelector('[data-confirm]');
  if (requireText) {
    dialog.querySelector('#confirm-text').addEventListener('input', (e) => { ok.disabled = e.target.value.trim() !== requireText; });
  }
  dialog.querySelector('[data-extra]')?.addEventListener('click', () => close('extra'));
  dialog.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); close('confirm'); });
  return done;
}

export function statePill(state) {
  return html`<span class="pill pill-${state.key}">${state.label}</span>`;
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00Z`);
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function busy(button, on, label = 'Saving…') {
  if (!button) return;
  if (on) { button.dataset.label = button.textContent; button.textContent = label; button.disabled = true; }
  else { button.textContent = button.dataset.label || button.textContent; button.disabled = false; }
}

export function errorBox(err) {
  return html`<div class="notice notice-error" role="alert"><strong>Something went wrong.</strong> ${err?.message || String(err)}</div>`;
}

export function downloadCsv(filename, rows) {
  const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const blob = new Blob([`﻿${rows.map((r) => r.map(cell).join(',')).join('\n')}`], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
