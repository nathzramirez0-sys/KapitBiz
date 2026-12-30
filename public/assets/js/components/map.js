// The real map on a business page: OpenStreetMap pictures ("tiles", 256 px squares) around the
// business, plain <img> elements only, so no map library and no outside code. It is drawn over the
// CSS map drawing (.map-art), which stays when the pictures cannot load.
// Only listings with an exact spot (latitude and longitude in the admin) get one: we never guess.
// The address of the pictures is in config.js (config.map); the CSP in public/_headers must allow it.
import { config } from '../config.js';
import { html, mount } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { icon } from './icons.js';

export const TILE = 256;
const ZOOM = { min: 12, start: 16, max: 18 };   // a town … a few streets … single buildings

const num = (v) => (v == null || v === '' ? NaN : Number(v));

/** Does this listing have an exact spot the map can show? (Web maps end at 85 degrees.) */
export function hasSpot(b) {
  return Math.abs(num(b.latitude)) <= 85 && Math.abs(num(b.longitude)) <= 180;
}

/** A place on the world map in pixels, at one zoom step. */
export function toPixels(lat, lng, zoom) {
  const size = TILE * 2 ** zoom;
  return {
    x: ((lng + 180) / 360) * size,
    y: ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * size,
  };
}

/** The other way round: those pixels as { lat, lng }. */
export function toSpot(x, y, zoom) {
  const size = TILE * 2 ** zoom;
  return { lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI, lng: (x / size) * 360 - 180 };
}

/** The tiles that cover a box of w x h px centred on (lat, lng); left/top are px from the centre. */
export function tilesFor(lat, lng, zoom, w, h) {
  const { x, y } = toPixels(lat, lng, zoom);
  return tilesAround(Math.round(x), Math.round(y), zoom, w, h);
}

/** The same for a centre in pixels. */
export function tilesAround(x0, y0, zoom, w, h) {
  const n = 2 ** zoom;
  const tiles = [];
  for (let y = Math.floor((y0 - h / 2) / TILE); y * TILE < y0 + h / 2; y++) {
    for (let x = Math.floor((x0 - w / 2) / TILE); x * TILE < x0 + w / 2; x++) {
      if (y >= 0 && y < n && x >= 0 && x < n) tiles.push({ x, y, left: x * TILE - x0, top: y * TILE - y0 });
    }
  }
  return tiles;
}

export const tileUrl = (z, { x, y }) => config.map.tiles.replace('{z}', z).replace('{x}', x).replace('{y}', y);

/** Markup: the drawing with the pin, and for a listing with an exact spot also the map controls. */
export function mapBox(b) {
  const pin = html`<span class="map-art__pin" aria-hidden="true">${icon('map-pin')}</span>`;
  if (!hasSpot(b)) return html`<div class="map-art" aria-hidden="true">${pin}</div>`;
  return html`<div class="map-art map-art--spot" id="biz-map" role="group" aria-label="${t('business.mapLabel', { name: b.name })}">
    <div class="map-art__tiles" aria-hidden="true"></div>
    ${pin}
    <div class="map-art__zoom" hidden>
      <button type="button" data-zoom="1" aria-label="${t('business.zoomIn')}">${icon('plus')}</button>
      <button type="button" data-zoom="-1" aria-label="${t('business.zoomOut')}">${icon('minus')}</button>
    </div>
    <a class="map-art__credit" href="${config.map.creditUrl}" target="_blank" rel="noopener" hidden>${config.map.credit}<span class="sr-only"> ${t('business.newTab')}</span></a>
  </div>`;
}

/** Fills the map of mapBox(b) once it comes near the screen. Does nothing without an exact spot. */
export function startMap(box, b, { signal } = {}) {
  if (!box || !hasSpot(b)) return;
  const lat = num(b.latitude); const lng = num(b.longitude);
  const layers = box.querySelector('.map-art__tiles');
  const buttons = [...box.querySelectorAll('[data-zoom]')];
  let zoom = ZOOM.start;
  let drawn = 0;   // the width covered so far

  // Each drawing is a new layer; the one below goes once the new pictures are in, so zooming
  // never flashes back to the drawing. A picture that fails is left out.
  function draw() {
    drawn = box.clientWidth;
    const layer = document.createElement('div');
    layer.className = 'map-art__layer';
    const tiles = tilesFor(lat, lng, zoom, drawn, box.clientHeight);
    let waiting = tiles.length;
    let loaded = 0;
    mount(layer, html`${tiles.map((p) => html`<img src="${tileUrl(zoom, p)}" alt="" width="${TILE}" height="${TILE}" decoding="async">`)}`);
    [...layer.children].forEach((img, i) => {
      img.style.left = `${tiles[i].left}px`;
      img.style.top = `${tiles[i].top}px`;
      const done = (ok) => {
        if (ok) { loaded += 1; show(); } else img.remove();
        waiting -= 1;
        if (waiting) return;
        if (loaded) while (layer.previousSibling) layer.previousSibling.remove();
        else undo(layer);
      };
      img.addEventListener('load', () => done(true), { once: true });
      img.addEventListener('error', () => done(false), { once: true });
    });
    layer.dataset.zoom = zoom;
    layers.append(layer);
    markButtons();
  }
  // aria-disabled, not disabled: the button keeps the keyboard focus at the last step
  const markButtons = () => buttons.forEach((btn) => btn.setAttribute('aria-disabled', String(!inRange(zoom + Number(btn.dataset.zoom)))));
  /** Not one picture of this layer came (no signal): stay at the map that was there. */
  function undo(layer) {
    layer.remove();
    if (!layers.lastElementChild) return;
    zoom = Number(layers.lastElementChild.dataset.zoom);
    markButtons();
  }
  const inRange = (z) => z >= ZOOM.min && z <= ZOOM.max;
  function show() {
    box.classList.add('is-on');
    box.querySelectorAll('.map-art__zoom, .map-art__credit').forEach((el) => { el.hidden = false; });
  }

  box.addEventListener('click', (e) => {
    const step = Number(e.target.closest('[data-zoom]')?.dataset.zoom);
    if (!step || !inRange(zoom + step)) return;
    zoom += step;
    draw();
  });

  const near = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    near.disconnect();
    draw();
    size.observe(box);
  }, { rootMargin: '300px' });
  const size = new ResizeObserver(() => { if (box.clientWidth > drawn) draw(); });   // the phone was turned
  near.observe(box);
  signal?.addEventListener('abort', () => { near.disconnect(); size.disconnect(); }, { once: true });
}
