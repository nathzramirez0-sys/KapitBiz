// "Pick on the map": a dialog with a map; a tap puts the pin. Gives the listing its map location.
import { html, openDialog, toast } from './ui.js';
import { icon } from './icons.js';
import { startView, inPhilippines } from './centres.js';

const round = ({ lat, lng }) => ({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });

/** spot: the saved { lat, lng } or null. areaSlug: where to start without one. Resolves the chosen spot, or null. */
export async function pickSpot({ spot = null, areaSlug = null, name = '' }) {
  const { dialog, close, done } = openDialog(html`<div class="dialog-body">
    <h2>Where is ${name || 'the business'}?</h2>
    <p class="muted">Tap the exact place on the map. Drag to move the map, and use + and − to come closer.</p>
    <div class="spot-map" id="spot-map"><div class="loading" role="status"><span class="spinner" aria-hidden="true"></span>Loading the map…</div></div>
    <p class="spot-line" id="spot-line" role="status"></p>
    <div class="dialog-actions">
      <button type="button" class="btn btn-soft spot-here" id="spot-here">${icon('locate')}I am at the shop now</button>
      <button type="button" class="btn btn-ghost" data-close>Cancel</button>
      <button type="button" class="btn btn-primary" id="spot-use" disabled>Use this spot</button></div>
  </div>`, { wide: true });
  const $ = (s) => dialog.querySelector(s);
  const stop = new AbortController();
  done.then(() => stop.abort());
  let chosen = spot;
  let map;
  let taps = 0;   // a place tapped while the phone is still looking counts, not the phone's answer
  const set = (s) => {
    chosen = round(s);
    map.pins([chosen]);
    const ok = inPhilippines(chosen);
    $('#spot-use').disabled = !ok;
    $('#spot-line').textContent = ok ? `Pin placed at ${chosen.lat}, ${chosen.lng}` : 'That spot is outside the Philippines.';
  };
  try {
    const { tileMap } = await import('../components/tile-map.js');
    map = await tileMap($('#spot-map'), {
      label: 'Map. Move it with the arrow keys, zoom with + and −, press Enter to put the pin in the middle.',
      view: spot ? { ...spot, zoom: 17 } : startView(areaSlug), onTap: (s) => { taps += 1; $('#spot-here').disabled = false; set(s); }, signal: stop.signal,
    });
  } catch (err) { console.error(err); close(null); toast('The map could not open. Check your internet connection, or type the two numbers.', 'error'); return done; }
  if (stop.signal.aborted) return done;
  if (spot) set(spot); else $('#spot-line').textContent = 'No pin yet.';
  $('#spot-use').addEventListener('click', () => close(chosen));
  $('#spot-here').addEventListener('click', () => {
    const btn = $('#spot-here');
    if (!navigator.geolocation) { toast('This browser cannot tell where you are.', 'error'); return; }
    btn.disabled = true;
    const before = taps;
    $('#spot-line').textContent = 'Asking your phone where you are…';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (stop.signal.aborted || taps !== before) return;
      btn.disabled = false;
      const s = { lat: coords.latitude, lng: coords.longitude };
      map.show({ ...s, zoom: 18 });
      set(s);
      if (inPhilippines(s) && coords.accuracy > 50) $('#spot-line').textContent += `. Your phone is only sure within ${Math.round(coords.accuracy)} meters: tap the exact building.`;
    }, (err) => {
      if (stop.signal.aborted || taps !== before) return;
      btn.disabled = false;
      $('#spot-line').textContent = err.code === 1 ? 'Your browser may not use your location for this site. Allow it, or tap the map.' : 'Your location was not found. Tap the map instead.';
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });
  return done;
}
