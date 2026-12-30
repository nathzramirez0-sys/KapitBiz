// The QR code of the poster (admin/qr.js), read back by a small decoder written separately from the standard,
// plus the examples that are printed in it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { qr, qrPath, correction } from '../public/assets/js/admin/qr.js';

test('error correction: the published example (HELLO WORLD, 1-M)', () => {
  assert.deepEqual(correction([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10),
    [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

// Tables of ISO/IEC 18004: the 15 format bits for level M and each mask, and the 18 version bits
const FORMAT_M = ['101010000010010', '101000100100101', '101111001111100', '101101101001011', '100010111111001', '100000011001110', '100111110010111', '100101010100000'];
const VERSION = { 7: '000111110010010100', 8: '001000010110111100', 9: '001001101010011001', 10: '001010010011010011' };
const LAYOUT = { 1: [[16], 10], 2: [[28], 16], 3: [[44], 26], 4: [[32, 32], 18], 5: [[43, 43], 24], 6: [[27, 27, 27, 27], 16], 7: [[31, 31, 31, 31], 18],
  8: [[38, 38, 39, 39], 22], 9: [[36, 36, 36, 37, 37], 22], 10: [[43, 43, 43, 43, 44], 26] };
const CENTRES = { 1: [], 2: [18], 3: [22], 4: [26], 5: [30], 6: [34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };

function decode(m) {
  const n = m.length; const version = (n - 17) / 4;
  const bit = (r, c) => (m[r][c] ? 1 : 0);
  // format bits, most significant first: around the top left square, and the copy at the two other squares
  const first = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]].map(([r, c]) => bit(r, c)).join('');
  const copy = [...[1, 2, 3, 4, 5, 6, 7].map((k) => bit(n - k, 8)), ...[8, 7, 6, 5, 4, 3, 2, 1].map((k) => bit(8, n - k))].join('');
  const mask = FORMAT_M.indexOf(first);
  assert.ok(mask >= 0, `format bits ${first}`);
  assert.equal(copy, first);
  assert.equal(bit(n - 8, 8), 1, 'the dark module');
  if (version >= 7) {
    let bits = ''; for (let i = 17; i >= 0; i--) bits += bit(Math.floor(i / 3), n - 11 + (i % 3));
    let other = ''; for (let i = 17; i >= 0; i--) other += bit(n - 11 + (i % 3), Math.floor(i / 3));
    assert.equal(bits, VERSION[version]); assert.equal(other, bits);
  }
  const square = (r, c) => { for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) assert.equal(bit(r + i, c + j), [i, j].some((k) => k === 0 || k === 6) || (i > 1 && i < 5 && j > 1 && j < 5) ? 1 : 0); };
  square(0, 0); square(0, n - 7); square(n - 7, 0);
  // which modules are not data
  const taken = (r, c) => (r < 9 && c < 9) || (r < 9 && c >= n - 8) || (r >= n - 8 && c < 9) || r === 6 || c === 6
    || (version >= 7 && ((r < 6 && c >= n - 11) || (c < 6 && r >= n - 11)))
    || CENTRES[version].some((a) => CENTRES[version].some((b) => !((a === 6 && (b === 6 || b === n - 7)) || (b === 6 && a === n - 7)) && Math.abs(r - a) <= 2 && Math.abs(c - b) <= 2));
  const flips = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0][mask];
  let bits = ''; let up = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c -= 1;
    for (let k = 0; k < n; k++) for (const cc of [c, c - 1]) { const r = up ? n - 1 - k : k; if (!taken(r, cc)) bits += bit(r, cc) ^ (flips(r, cc) ? 1 : 0); }
    up = !up;
  }
  const words = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  const [sizes, ec] = LAYOUT[version];
  assert.equal(words.length, sizes.reduce((a, b) => a + b, 0) + sizes.length * ec, 'every place is used');
  const blocks = sizes.map(() => []); let at = 0;
  for (let i = 0; i < Math.max(...sizes); i++) sizes.forEach((s, b) => { if (i < s) blocks[b].push(words[at++]); });
  for (let i = 0; i < ec; i++) sizes.forEach((_, b) => blocks[b].push(words[at++]));
  // Reed-Solomon: a block without errors is 0 at every power of 2 (logarithm tables, unlike the encoder)
  const exp = [1]; for (let i = 1; i < 255; i++) exp[i] = exp[i - 1] * 2 > 255 ? (exp[i - 1] * 2) ^ 0x11D : exp[i - 1] * 2;
  const mul = (a, b) => (a && b ? exp[(exp.indexOf(a) + exp.indexOf(b)) % 255] : 0);
  for (const b of blocks) for (let i = 0; i < ec; i++) assert.equal(b.reduce((sum, w) => mul(sum, exp[i]) ^ w, 0), 0, 'a block has errors');
  const data = blocks.flatMap((b, i) => b.slice(0, sizes[i])).map((w) => w.toString(2).padStart(8, '0')).join('');
  assert.equal(data.slice(0, 4), '0100', 'byte mode');
  const wide = version > 9 ? 16 : 8; const length = parseInt(data.slice(4, 4 + wide), 2);
  const bytes = Array.from({ length }, (_, i) => parseInt(data.slice(4 + wide + i * 8, 12 + wide + i * 8), 2));
  return { text: new TextDecoder().decode(Uint8Array.from(bytes)), version, mask };
}

test('every size reads back to the same address', () => {
  const seen = new Set(); const masks = new Set();
  for (let length = 1; length <= 213; length++) {
    const text = 'https://kapitbiz.pages.dev/b/lechon-house-ng-carcar-2-'.repeat(5).slice(length % 7, (length % 7) + length);
    const { text: back, version, mask } = decode(qr(text));
    assert.equal(back, text);
    seen.add(version); masks.add(mask);
  }
  assert.deepEqual([...seen], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.ok(masks.size >= 5, 'different masks are used');
  assert.equal(decode(qr('Piña ₱100')).text, 'Piña ₱100');
  assert.throws(() => qr('x'.repeat(214)), /too long/);
});

test('the drawing has the white border a phone needs, and every dark square', () => {
  const rows = qr('https://kapitbiz.pages.dev/b/aling-nena');
  const { d, size } = qrPath(rows);
  assert.equal(size, rows.length + 8);
  const drawn = rows.map((r) => r.map(() => false));
  for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(w); i++) drawn[y - 4][x - 4 + i] = true;
  assert.deepEqual(drawn, rows);
});
