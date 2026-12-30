// The Preview tab (/admin/preview): the business page as visitors would see it, drawn with the public site's own code
// from what the listing form put in this browser's storage (preview-data.js). Nothing is saved or sent anywhere, and
// the page needs no sign-in: without that stored copy it has nothing to show.
import { config } from '../config.js';
import { html, mount } from '../lib/html.js';
import { select, getProvinces, getRegions } from '../lib/api.js';
import { header, footer, setChrome, emptyState } from '../components/layout.js';
import { drawBusiness } from '../pages/business.js';
import { listenForLook } from '../lib/look.js';
import { PREVIEW_KEY } from './preview-data.js';

for (const [k, v] of Object.entries(config.colors)) {
  document.documentElement.style.setProperty(`--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`, v);
}
mount(document.getElementById('site-header'), header());
mount(document.getElementById('site-footer'), footer());
listenForLook();

/** The copy from the form. It moves to this tab's own storage, so a reload still shows it and nothing is left behind. */
function takeCopy() {
  try {
    const fresh = localStorage.getItem(PREVIEW_KEY);
    if (fresh) { sessionStorage.setItem(PREVIEW_KEY, fresh); localStorage.removeItem(PREVIEW_KEY); }
    return JSON.parse(sessionStorage.getItem(PREVIEW_KEY));
  } catch { return null; }
}

/** Its province and region, as get_business() gives them. If that fails, the page only misses those names. */
async function withArea(b) {
  try {
    const [[place], provinces, regions] = await Promise.all([
      select('locations', `select=province_id,region_id&id=eq.${Number(b.location.id)}`), getProvinces(), getRegions(),
    ]);
    return { ...b, province: provinces.find((p) => p.id === place?.province_id) || null, region: regions.find((r) => r.id === place?.region_id) || null };
  } catch (err) {
    console.error(err);
    return { ...b, province: null, region: null };
  }
}

const main = document.getElementById('main');
const bar = document.getElementById('preview-bar');
const b = takeCopy();
if (b) {
  mount(bar, html`<p><strong>Preview.</strong> Only you can see this. Changes you haven’t saved are included.</p>
    <button type="button" class="preview-bar__close">Close preview</button>`);
  bar.querySelector('button').addEventListener('click', () => {
    window.close();
    // Still here: this browser only lets people close tabs themselves
    setTimeout(() => mount(bar, html`<p>Close this tab to go back to the form.</p>`), 300);
  });
  drawBusiness(main, await withArea(b), { signal: new AbortController().signal, preview: true });
} else {
  setChrome({ tabbar: true });
  mount(bar, html`<p><strong>Preview.</strong></p>`);
  mount(main, html`<div class="container page page--full">${emptyState('Nothing to preview yet',
    'Open a business in the admin, then press Preview at the bottom of its form.',
    html`<p><a class="btn" href="/admin/#/listings">Open the listings</a></p>`, { level: 1 })}</div>`);
}
