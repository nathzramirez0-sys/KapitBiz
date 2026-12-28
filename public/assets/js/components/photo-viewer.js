// Photos full screen, over the page. Swipe, the arrow buttons or the arrow keys move between them; the X, Esc, the
// dark area around a photo, or the phone's Back button closes it (styles: site.css section 38).
import { html, mount } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let isOpen = false;

/** Browsers from before 2022 have no <dialog>: there the photo's own link opens it in a new tab. */
export const canOpenPhotos = () => typeof globalThis.HTMLDialogElement?.prototype.showModal === 'function';

// An open photo is one extra step in the browser's history (see Closing, below). After a reload, or with the browser's
// Forward button, the page can be on that step without a photo: step off it, or the next Back would seem to do nothing.
const stepOff = () => { if (!isOpen && history.state?.viewer) history.back(); };
globalThis.addEventListener?.('popstate', stepOff);
if (globalThis.history) setTimeout(stepOff);

/**
 * openPhotos(photos, { start, label, signal, onClose })
 * photos: [{ url, alt, width, height }]. start: which one first. label: names the window for screen readers.
 * signal: aborted when the page is left. onClose(index): the photo that was on the screen last.
 */
export function openPhotos(photos, { start = 0, label = '', signal, onClose } = {}) {
  if (isOpen || !photos.length) return;
  isOpen = true;
  const many = photos.length > 1;
  const altOf = (p, i) => p.alt || t('a11y.photoNumber', { n: i + 1, total: photos.length });
  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.setAttribute('aria-label', label);
  mount(dialog, html`
    <p class="sr-only" role="status"></p>
    <p class="viewer__count" aria-hidden="true"></p>
    <button class="viewer__btn viewer__close" type="button" aria-label="${t('photos.close')}">${icon('x')}</button>
    <div class="viewer__track" tabindex="-1">
      ${photos.map((p, i) => html`<div class="viewer__slide"><img src="${p.url}" alt="${altOf(p, i)}" decoding="async"
        width="${p.width || 1200}" height="${p.height || 800}" ${i === start ? '' : html`loading="lazy"`}></div>`)}
    </div>
    <p class="viewer__caption" aria-hidden="true"></p>
    ${many ? html`<button class="viewer__btn viewer__prev" type="button" aria-label="${t('photos.previous')}">${icon('chevron-left')}</button>
      <button class="viewer__btn viewer__next" type="button" aria-label="${t('photos.next')}">${icon('chevron-right')}</button>` : ''}`);
  const $ = (s) => dialog.querySelector(s);
  const track = $('.viewer__track');

  // ---- Which photo is showing ----
  let index = start;
  const show = (i) => {
    index = i;
    $('.viewer__caption').textContent = photos[i].alt || '';
    if (!many) return;
    const number = t('a11y.photoNumber', { n: i + 1, total: photos.length });
    $('[role="status"]').textContent = photos[i].alt ? `${number}: ${photos[i].alt}` : number;
    $('.viewer__count').textContent = t('photos.count', { n: i + 1, total: photos.length });
    // aria-disabled, not disabled: a button that turns off must not lose the keyboard focus
    $('.viewer__prev').setAttribute('aria-disabled', String(i === 0));
    $('.viewer__next').setAttribute('aria-disabled', String(i === photos.length - 1));
  };
  let moving = false;   // a button or key started the move: ignore the photos it slides past
  let settled;
  let width = 0;
  const sync = () => {
    const i = Math.round(track.scrollLeft / width);
    if (i !== index && photos[i]) show(i);
  };
  const go = (i, smooth = true) => {
    const to = Math.max(0, Math.min(photos.length - 1, i));
    moving = true;
    show(to);
    track.scrollTo({ left: to * track.clientWidth, behavior: smooth && !calm() ? 'smooth' : 'instant' });
    rest();
  };
  const rest = () => { clearTimeout(settled); settled = setTimeout(() => { moving = false; sync(); }, 150); };
  track.addEventListener('scroll', () => {
    if (moving) { rest(); return; }
    if (track.clientWidth === width) sync();   // otherwise the screen is turning: the observer below puts the photo back
  }, { passive: true });
  const turned = new ResizeObserver(() => { width = track.clientWidth; go(index, false); });

  $('.viewer__prev')?.addEventListener('click', () => go(index - 1));
  $('.viewer__next')?.addEventListener('click', () => go(index + 1));
  // On the document: a click beside the buttons takes the focus out of the dialog
  const onKey = (e) => {
    const to = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: photos.length - 1 }[e.key];
    if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    go(to);
  };
  document.addEventListener('keydown', onKey);

  // Zoomed in with two fingers: one finger then moves around in the photo, instead of swiping to the next one
  const zoom = window.visualViewport;
  const onZoom = () => track.classList.toggle('is-zoomed', zoom.scale > 1.01);
  zoom?.addEventListener('resize', onZoom);

  // ---- Closing. While it is open there is one extra step in the browser's history, so Back closes the photo
  // instead of leaving the page. It keeps the page's own id, so the router knows there is nothing to draw. ----
  history.pushState({ ...history.state, viewer: true }, '');
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    isOpen = false;
    turned.disconnect();
    window.removeEventListener('popstate', finish);
    signal?.removeEventListener('abort', finish);
    document.removeEventListener('keydown', onKey);
    zoom?.removeEventListener('resize', onZoom);
    clearTimeout(settled);
    if (dialog.open) dialog.close();
    dialog.remove();
    if (!signal?.aborted) onClose?.(index);
  };
  window.addEventListener('popstate', finish);
  let closing = false;   // one step back only, also when the X is tapped twice
  const close = () => {
    if (closing) return;
    closing = true;
    if (history.state?.viewer) history.back(); else finish();
  };
  $('.viewer__close').addEventListener('click', close);
  track.addEventListener('click', (e) => { if (!e.target.closest('img')) close(); });
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  dialog.addEventListener('close', () => { if (!done) close(); });   // the browser closed it by itself
  signal?.addEventListener('abort', finish);

  document.body.append(dialog);
  dialog.showModal();
  turned.observe(track);
  if (zoom) onZoom();
  show(start);
}
