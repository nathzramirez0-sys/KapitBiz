// A map you can move: drag, pinch, mouse wheel, buttons and arrow keys. Used by the Directory's map and by the
// admin to pick a spot. Like the small map on a business page (map.js) it is made of OpenStreetMap pictures in
// plain <img> elements: no map library, no outside code. Loaded only when somebody opens a map.
import { config } from '../config.js';
import { html, mount } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';
import { TILE, toPixels, toSpot, tilesAround, tileUrl } from './map.js';

const EXTRA = 200;     // px of map loaded around what you see, so a short drag shows no gaps
const TOUCHING = 40;   // pins closer than this (px) become one pin with a number

/** The zoom and centre that show all these { lat, lng } in a box of w x h px. */
export function fitTo(spots, w, h, { min = 5, max = 15, pad = 44 } = {}) {
  const lats = spots.map((s) => s.lat); const lngs = spots.map((s) => s.lng);
  const [north, south, west, east] = [Math.max(...lats), Math.min(...lats), Math.min(...lngs), Math.max(...lngs)];
  let zoom = max;
  for (; zoom > min; zoom--) {
    const a = toPixels(north, west, zoom); const b = toPixels(south, east, zoom);
    if (b.x - a.x <= w - 2 * pad && b.y - a.y <= h - 2 * pad) break;
  }
  const a = toPixels(north, west, zoom); const b = toPixels(south, east, zoom);
  return { ...toSpot((a.x + b.x) / 2, (a.y + b.y) / 2, zoom), zoom };
}

/** Pins that would touch at this zoom go together: [{ x, y, items }], x and y in pixels on the world map. */
export function groupPins(items, zoom, gap = TOUCHING) {
  const groups = [];
  for (const item of items) {
    const { x, y } = toPixels(item.lat, item.lng, zoom);
    const near = groups.find((g) => Math.hypot(g.x - x, g.y - y) < gap);
    if (near) near.items.push(item); else groups.push({ x, y, items: [item] });
  }
  return groups;
}

let styles = null;
/** Its own small stylesheet, so the two sites that use a map don't both carry it. */
function loadStyles() {
  styles ??= new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/assets/css/tile-map.css';
    link.onload = resolve;
    link.onerror = () => { styles = null; link.remove(); resolve(); };
    document.head.append(link);
  });
  return styles;
}

/**
 * Draws a map in box. view: { lat, lng, zoom }.
 *   onTap({ lat, lng })     a tap on the map itself, or Enter for its middle
 *   onPin(items)            a tap on a pin; several items only when they are on the same spot
 *   pinLabel(items)         what a screen reader says for a pin
 * Gives back { pins(items), show(view), fit(items), me(spot), mark(item), view, end() }. Items need lat and lng.
 */
export async function tileMap(box, { label, view, min = 5, max = 18, onTap = null, onPin = null, pinLabel = () => '', signal } = {}) {
  await loadStyles();
  mount(box, html`<div class="tmap" role="group" tabindex="0" aria-label="${label}">
    <div class="tmap__tiles" aria-hidden="true"></div><div class="tmap__pins"></div>
    <p class="tmap__off" role="status" hidden></p>
    <div class="tmap__zoom">
      <button type="button" data-zoom="1" aria-label="${t('business.zoomIn')}">${icon('plus')}</button>
      <button type="button" data-zoom="-1" aria-label="${t('business.zoomOut')}">${icon('minus')}</button></div>
    <a class="tmap__credit" href="${config.map.creditUrl}" target="_blank" rel="noopener">${config.map.credit}<span class="sr-only"> ${t('business.newTab')}</span></a>
  </div>`);
  const map = box.querySelector('.tmap');
  const [tiles, pinBox, off] = ['tiles', 'pins', 'off'].map((k) => map.querySelector(`.tmap__${k}`));
  const buttons = [...map.querySelectorAll('[data-zoom]')];

  let zoom = view.zoom;
  let mid = toPixels(view.lat, view.lng, zoom);   // the middle of the map, in pixels at this zoom
  let layers = [];         // one per zoom step; the last is the current one, older ones stay under it until it has loaded
  let filledAt = null;     // the middle when tiles were last added
  let items = []; let groups = []; let here = null; let marked = null;
  let anyLoaded = false;
  let base = { x: 0, y: 0 };   // what the pins are placed from: whole-world pixels are too large for a style

  // ---- drawing ----
  const place = () => {
    const size = TILE * 2 ** zoom;
    mid = { x: Math.min(Math.max(mid.x, 0), size), y: Math.min(Math.max(mid.y, 0), size) };
    for (const l of layers) {
      const s = 2 ** (zoom - l.zoom);
      l.el.style.transform = `translate(${Math.round(l.x * s - mid.x)}px, ${Math.round(l.y * s - mid.y)}px) scale(${s})`;
    }
    movePins();
    if (!filledAt || Math.hypot(filledAt.x - mid.x, filledAt.y - mid.y) > EXTRA / 2 - 20) fill();
  };
  function fill() {
    filledAt = { ...mid };
    let l = layers.at(-1);
    if (l?.zoom !== zoom) {
      l = { zoom, x: Math.round(mid.x), y: Math.round(mid.y), el: document.createElement('div'), imgs: new Map(), waiting: 0 };
      l.el.className = 'tmap__layer';
      layers.push(l);
      tiles.append(l.el);
      l.el.style.transform = `translate(${Math.round(l.x - mid.x)}px, ${Math.round(l.y - mid.y)}px)`;
    }
    const wanted = tilesAround(Math.round(mid.x), Math.round(mid.y), zoom, map.clientWidth + EXTRA, map.clientHeight + EXTRA);
    for (const tile of wanted) {
      const key = `${tile.x}/${tile.y}`;
      if (l.imgs.has(key)) continue;
      const img = document.createElement('img');
      Object.assign(img, { alt: '', width: TILE, height: TILE, decoding: 'async', draggable: false });
      img.style.left = `${tile.x * TILE - l.x}px`;
      img.style.top = `${tile.y * TILE - l.y}px`;
      l.imgs.set(key, img);
      l.waiting += 1;
      const done = (ok) => {
        if (ok) { anyLoaded = true; off.hidden = true; } else { img.remove(); l.imgs.delete(key); }
        l.waiting -= 1;
        if (l.waiting) return;
        if (!anyLoaded) { off.hidden = false; off.textContent = t('map.off'); }
        // The current step is complete: the older ones under it can go
        if (l === layers.at(-1) && l.imgs.size) { layers.slice(0, -1).forEach((o) => o.el.remove()); layers = [l]; }
      };
      img.addEventListener('load', () => done(true), { once: true });
      img.addEventListener('error', () => done(false), { once: true });
      img.src = tileUrl(zoom, tile);
      l.el.append(img);
    }
    const keep = new Set(wanted.map((w) => `${w.x}/${w.y}`));
    if (l.imgs.size > 160) for (const [key, img] of l.imgs) if (!keep.has(key) && img.complete) { img.remove(); l.imgs.delete(key); }
  }
  function movePins() { pinBox.style.transform = `translate(${Math.round(base.x - mid.x)}px, ${Math.round(base.y - mid.y)}px)`; }
  const has = (g) => !!marked && g.items.includes(marked);
  function drawPins() {
    const focused = pinBox.contains(document.activeElement);
    groups = groupPins(items, zoom);
    base = { x: Math.round(mid.x), y: Math.round(mid.y) };
    movePins();
    const put = (el, { x, y }) => { el.style.left = `${x - base.x}px`; el.style.top = `${y - base.y}px`; };
    mount(pinBox, html`${here ? html`<span class="tmap__me" data-me></span>` : ''}${groups.map((g, i) => (onPin
      ? html`<button type="button" class="tmap__pin${g.items.length > 1 ? ' tmap__pin--many' : ''}${has(g) ? ' is-on' : ''}" data-pin="${i}" aria-label="${pinLabel(g.items)}">${g.items.length > 1 ? g.items.length : icon('map-pin')}</button>`
      : html`<span class="tmap__pin is-on" data-pin="${i}">${icon('map-pin')}</span>`))}`);
    pinBox.querySelectorAll('[data-pin]').forEach((p) => put(p, groups[p.dataset.pin]));
    if (here) put(pinBox.querySelector('[data-me]'), toPixels(here.lat, here.lng, zoom));
    if (focused) map.focus({ preventScroll: true });   // that pin is gone; the keys and the wheel go on working
  }
  const markButtons = () => buttons.forEach((b) => b.setAttribute('aria-disabled', String(zoom + Number(b.dataset.zoom) > max || zoom + Number(b.dataset.zoom) < min)));
  const redraw = () => { filledAt = null; place(); drawPins(); markButtons(); };

  const show = (v) => { zoom = Math.min(Math.max(v.zoom ?? zoom, min), max); mid = toPixels(v.lat, v.lng, zoom); redraw(); };
  /** One or more steps closer or further away; the place at (x, y) from the middle stays where it is. */
  const zoomBy = (step, at = { x: 0, y: 0 }) => {
    const next = Math.min(Math.max(zoom + step, min), max);
    if (next === zoom) return;
    const s = 2 ** (next - zoom);
    mid = { x: (mid.x + at.x) * s - at.x, y: (mid.y + at.y) * s - at.y };
    zoom = next;
    redraw();
  };
  const fit = (list, options = {}) => { if (list.length) show(fitTo(list, map.clientWidth, map.clientHeight, { min, ...options })); };

  // ---- moving ----
  const fromMiddle = (e) => { const r = map.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
  const fingers = new Map();
  let start = null; let dragged = false; let apart = 0; let frame = 0;
  const later = () => { frame ||= requestAnimationFrame(() => { frame = 0; place(); }); };
  const distance = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  map.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.tmap__zoom, .tmap__credit')) return;
    if (!fingers.size) { dragged = false; start = fromMiddle(e); }
    fingers.set(e.pointerId, fromMiddle(e));
    if (fingers.size === 2) { dragged = true; apart = distance(); }
  });
  map.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    if (e.pointerType === 'mouse' && !e.buttons) { lift(e); return; }   // let go outside the map
    const now = fromMiddle(e);
    if (!dragged) {
      if (Math.hypot(now.x - start.x, now.y - start.y) < 6) return;   // a tap is never perfectly still
      dragged = true;
    }
    if (!map.hasPointerCapture(e.pointerId)) { map.setPointerCapture(e.pointerId); map.classList.add('is-moving'); }
    mid = { x: mid.x - (now.x - was.x) / fingers.size, y: mid.y - (now.y - was.y) / fingers.size };
    fingers.set(e.pointerId, now);
    if (fingers.size === 2) {
      const d = distance(); const [a, b] = [...fingers.values()];
      const step = d > apart * 1.5 ? 1 : d < apart / 1.5 ? -1 : 0;
      if (step) { apart = d; zoomBy(step, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); }
    }
    later();
  });
  const lift = (e) => { fingers.delete(e.pointerId); if (!fingers.size) map.classList.remove('is-moving'); };
  map.addEventListener('pointerup', lift);
  map.addEventListener('pointercancel', lift);

  map.addEventListener('click', (e) => {
    const step = e.target.closest('[data-zoom]');
    if (step) { zoomBy(Number(step.dataset.zoom)); return; }
    if (e.target.closest('.tmap__credit')) return;
    if (dragged && e.detail) return;   // the end of a drag; e.detail is 0 for a key press on a pin
    const pin = onPin && e.target.closest('[data-pin]');
    if (pin) {
      const g = groups[pin.dataset.pin];
      const same = g.items.every((i) => i.lat === g.items[0].lat && i.lng === g.items[0].lng);
      if (g.items.length > 1 && !same && zoom < max) {
        const before = zoom;
        fit(g.items, { max });
        if (zoom === before) zoomBy(1);
        map.focus({ preventScroll: true });
      } else onPin(g.items);
      return;
    }
    if (onTap) { const p = fromMiddle(e); onTap(toSpot(mid.x + p.x, mid.y + p.y, zoom)); }
  });
  map.addEventListener('keydown', (e) => {
    if (e.target !== map || e.ctrlKey || e.metaKey || e.altKey) return;
    const move = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] }[e.key];
    if (move) { mid = { x: mid.x + move[0], y: mid.y + move[1] }; place(); }
    else if (e.key === '+' || e.key === '=') zoomBy(1);
    else if (e.key === '-') zoomBy(-1);
    else if (e.key === 'Enter' && onTap) onTap(toSpot(mid.x, mid.y, zoom));
    else return;
    e.preventDefault();
  });
  // The wheel scrolls the page until you have clicked on the map
  let turned = 0; let lastStep = 0;
  map.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !map.contains(document.activeElement)) return;
    e.preventDefault();
    turned += e.deltaMode ? e.deltaY * 40 : e.deltaY;
    if (Math.abs(turned) < 50 || e.timeStamp - lastStep < 150) return;
    lastStep = e.timeStamp;
    zoomBy(turned < 0 ? 1 : -1, fromMiddle(e));
    turned = 0;
  }, { passive: false });

  map.addEventListener('scroll', () => map.scrollTo(0, 0));   // a pin that gets the focus may not scroll the box itself
  const size = new ResizeObserver(() => { filledAt = null; place(); });
  const end = () => { size.disconnect(); cancelAnimationFrame(frame); };
  signal?.addEventListener('abort', end, { once: true });
  if (!signal?.aborted) { redraw(); size.observe(map); }

  return {
    pins(list) { items = list; marked = null; drawPins(); },
    me(spot) { here = spot; drawPins(); },
    mark(item) {   // the pins themselves stay, and so does the keyboard focus
      marked = item;
      pinBox.querySelectorAll('[data-pin]').forEach((p) => p.classList.toggle('is-on', !onPin || has(groups[p.dataset.pin])));
    },
    show, fit, end,
    get view() { return { ...toSpot(mid.x, mid.y, zoom), zoom }; },
  };
}
