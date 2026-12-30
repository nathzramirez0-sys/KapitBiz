// The QR poster of one listing (/admin/poster?b=<web address>): one A4 page to print and put up in the shop.
// It shows public details only, read the way every visitor reads them, so it needs no sign-in and exists only for
// listings that are on the site.
import { config } from '../config.js';
import { html, mount } from '../lib/html.js';
import { rpc } from '../lib/api.js';
import { areaName } from '../lib/business-seo.js';
import { icon } from './icons.js';
import { qr, qrPath } from './qr.js';

const WORDS = {
  en: { find: 'Find us on', scan: 'Scan me', how: 'Point your phone’s camera at the code, then tap the link.', gets: ['Opening hours', 'Call or chat', 'Map'], or: 'Or type this address:' },
  fil: { find: 'Hanapin kami sa', scan: 'I-scan ako', how: 'Itutok ang camera ng phone mo sa code, tapos i-tap ang link.', gets: ['Oras ng bukas', 'Tawag o chat', 'Mapa'], or: 'O i-type ang address na ito:' },
};

const app = document.getElementById('poster-app');
const slug = new URLSearchParams(location.search).get('b') || '';

const code = ({ d, size }) => html`<svg class="poster__code" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;

const page = (b, url, path, lang) => {
  const w = WORDS[lang];
  const { first, second } = config.brand.wordmark;
  const size = b.name.length > 44 ? 'long' : b.name.length > 22 ? 'mid' : 'short';
  return html`<article class="poster" lang="${lang}">
    <p class="poster__find">${w.find} <strong>${first}<em>${second}</em></strong></p>
    <h1 class="poster__name poster__name--${size}">${b.name}</h1>
    <p class="poster__place">${[b.location?.name, areaName(b)].filter(Boolean).join(', ')}</p>
    <div class="poster__card">${code(path)}<p class="poster__scan">${w.scan}</p></div>
    <p class="poster__how">${w.how}</p>
    <ul class="poster__gets">${w.gets.map((g, i) => html`<li>${icon(['clock', 'message-circle', 'map-pin'][i])}${g}</li>`)}</ul>
    <p class="poster__url"><span>${w.or}</span><strong>${url.replace(/^https?:\/\//, '')}</strong></p>
  </article>`;
};

/** The code alone as a PNG picture, big enough for print, for a tarpaulin or a Facebook post. */
function savePicture({ d, size }) {
  const scale = Math.ceil(1200 / size);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#000'; ctx.fill(new Path2D(d));
  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `kapitbiz-qr-${slug}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }, 'image/png');
}

async function start() {
  let b;
  try { b = slug && await rpc('get_business', { p_slug: slug }); }
  catch (err) {
    console.error(err);
    mount(app, html`<div class="poster-msg"><h1>The poster could not load</h1><p>Check your internet connection, then reload this page.</p></div>`);
    return;
  }
  if (!b) {
    mount(app, html`<div class="poster-msg"><h1>No poster yet</h1><p>This listing is not on the site right now, so the code would lead nowhere.
      Make it Active first, then open the poster again from the listing.</p><p><a class="btn" href="/admin/#/listings">Open the listings</a></p></div>`);
    return;
  }
  const url = `${config.site.url}/b/${b.slug}`;
  const path = qrPath(qr(url));
  document.title = `QR poster: ${b.name}`;   // also the suggested name when you save it as a PDF
  mount(app, html`<div class="poster-bar">
      <div class="poster-bar__buttons"><button type="button" class="btn btn-accent" id="print">${icon('printer')}Print or save as PDF</button>
        <button type="button" class="btn btn-glass" id="picture">${icon('download')}QR code as picture</button>
        <label class="poster-bar__lang">Language <select class="input input--glass" id="lang"><option value="en">English</option><option value="fil">Filipino</option></select></label></div>
      <p>Paper size A4. Scan it once with your own phone before you print many. After printing, do not change the web address of this listing: the code would stop working.</p>
    </div><div id="sheet"></div>`);
  const draw = () => mount(document.getElementById('sheet'), page(b, url, path, document.getElementById('lang').value));
  draw();
  document.getElementById('lang').addEventListener('change', draw);
  document.getElementById('print').addEventListener('click', () => window.print());
  document.getElementById('picture').addEventListener('click', () => savePicture(path));
}
start();
