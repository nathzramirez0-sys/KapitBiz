// The map on business pages (components/map.js): the right pictures for a spot, only for listings
// with an exact spot, and only from the address that the CSP allows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSpot, tilesFor } from '../public/assets/js/components/map.js';
import { config } from '../public/assets/js/config.js';
import { headersFor, parseCsp } from './support/headers.mjs';

test('hasSpot: only real coordinates', () => {
  assert.equal(hasSpot({ latitude: 10.3157, longitude: 123.8854 }), true);
  assert.equal(hasSpot({ latitude: '10.3157', longitude: '123.8854' }), true, 'texts from the preview');
  assert.equal(hasSpot({ latitude: 0, longitude: 0 }), true);
  for (const [latitude, longitude] of [[null, null], [10.3, null], [undefined, 123], ['', ''], ['abc', 1], [90, 10], [10, 181]]) {
    assert.equal(hasSpot({ latitude, longitude }), false, `${latitude}, ${longitude}`);
  }
});

test('tilesFor: the box is covered without gaps and the spot is where the pin points', () => {
  // the tile formula of the OpenStreetMap wiki, written the other way (log + 1/cos)
  const reference = (lat, lng, z) => {
    const r = (lat * Math.PI) / 180;
    return [((lng + 180) / 360) * 2 ** z, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z];
  };
  for (const [lat, lng] of [[14.5995, 120.9842], [5.03, 119.77], [20.45, 121.97], [-33.86, 151.2]]) {
    for (const z of [12, 16, 18]) {
      for (const [w, h] of [[288, 208], [341, 208], [700, 208]]) {
        const tiles = tilesFor(lat, lng, z, w, h);
        const [rx, ry] = reference(lat, lng, z);
        const mid = tiles.find((p) => p.x === Math.floor(rx) && p.y === Math.floor(ry));
        assert.ok(mid, 'the tile with the spot is there');
        assert.ok(Math.abs(-mid.left - (rx % 1) * 256) <= 1 && Math.abs(-mid.top - (ry % 1) * 256) <= 1, 'the spot is at the centre');
        assert.ok(Math.min(...tiles.map((p) => p.left)) <= -w / 2 && Math.max(...tiles.map((p) => p.left + 256)) >= w / 2, 'left to right');
        assert.ok(Math.min(...tiles.map((p) => p.top)) <= -h / 2 && Math.max(...tiles.map((p) => p.top + 256)) >= h / 2, 'top to bottom');
        const [cols, rows] = [new Set(tiles.map((p) => p.x)).size, new Set(tiles.map((p) => p.y)).size];
        assert.equal(tiles.length, cols * rows);
        assert.ok(cols <= Math.ceil(w / 256) + 1 && rows <= Math.ceil(h / 256) + 1, 'no more pictures than needed');
      }
    }
  }
});

test('the CSP allows the map pictures of config.js, and nothing more than pictures', () => {
  const csp = parseCsp(headersFor('/b/x')['content-security-policy']);
  const { protocol, host, origin } = new URL(config.map.tiles);
  assert.equal(protocol, 'https:');
  assert.ok(csp['img-src'].includes(origin));
  for (const [name, sources] of Object.entries(csp)) if (name !== 'img-src') assert.ok(!sources.some((s) => s.includes(host)), name);
  assert.match(config.map.credit, /OpenStreetMap/, 'its rules ask for a visible credit');
});
