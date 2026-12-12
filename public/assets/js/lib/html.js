/**
 * Safe HTML building — the main defense against XSS.
 *
 *   html`<h2>${business.name}</h2>`   -> the name is ESCAPED automatically
 *   html`<div>${raw(trustedHtml)}</div>` -> only for HTML you wrote yourself
 *
 * Never build HTML with + or plain template strings from database values.
 * Links from the database must go through safeUrl() so "javascript:" links are dropped.
 * Put the result into the page with mount() or append() only: they are the one way to the
 * innerHTML / insertAdjacentHTML sinks (through the Trusted Types policy in trusted.js).
 */
import { trustedHTML } from './trusted.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' };

export function esc(value) {
  return String(value ?? '').replace(/[&<>"'`]/g, (c) => ESCAPES[c]);
}

class SafeHtml {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

/** Mark a string as trusted HTML. Use ONLY for text written by you, never for database values. */
export const raw = (s) => new SafeHtml(String(s ?? ''));

function render(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof SafeHtml) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}

export function html(strings, ...values) {
  let out = '';
  strings.forEach((s, i) => { out += s + (i < values.length ? render(values[i]) : ''); });
  return new SafeHtml(out);
}

/** Returns a normalized URL if it uses an allowed scheme, otherwise null. */
export function safeUrl(value, allowed = ['http:', 'https:']) {
  if (!value) return null;
  try {
    const u = new URL(String(value).trim());
    return allowed.includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

/** Replace what an element holds with SafeHtml from html``. Anything else (a plain string, a
 *  number) is escaped and shows as text, so a database value can never become markup here. */
export function mount(el, content) {
  el.innerHTML = trustedHTML(render(content));
  return el;
}

/** Add SafeHtml from html`` at the end of an element (e.g. the next page of results). Plain
 *  strings are escaped, as in mount(). */
export function append(el, content) {
  el.insertAdjacentHTML('beforeend', trustedHTML(render(content)));
  return el;
}
