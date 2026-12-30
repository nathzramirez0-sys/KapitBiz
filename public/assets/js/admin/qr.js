// QR codes for the poster (admin/poster.js), made here in the browser: the address of a listing is never sent to a
// QR service. Only what a web address needs: byte mode, error correction M (still readable with about 15% damaged),
// versions 1 to 10 (up to 213 characters). Follows ISO/IEC 18004; tests/qr.test.mjs reads the codes back.

// Per version: [error correction codewords per block, [blocks, data codewords in each], ...]
const BLOCKS = [null, [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]], [16, [4, 27]], [18, [4, 31]],
  [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const capacity = (v) => BLOCKS[v].slice(1).reduce((n, [blocks, size]) => n + blocks * size, 0);

/** Multiply in the field GF(256) that QR codes use. */
function times(a, b) {
  let out = 0;
  for (let i = 7; i >= 0; i--) out = ((out << 1) ^ ((out >>> 7) * 0x11D)) ^ (((b >>> i) & 1) * a);
  return out;
}

/** The error correction codewords (Reed-Solomon) for one block. */
export function correction(data, count) {
  const gen = Array(count).fill(0); gen[count - 1] = 1;
  for (let i = 0, root = 1; i < count; i++, root = times(root, 2)) {
    for (let j = 0; j < count; j++) gen[j] = times(gen[j], root) ^ (gen[j + 1] ?? 0);
  }
  const rest = Array(count).fill(0);
  for (const byte of data) {
    const factor = byte ^ rest.shift();
    rest.push(0);
    gen.forEach((g, i) => { rest[i] ^= times(g, factor); });
  }
  return rest;
}

/** The text as codewords: length, bytes, padding, split into blocks with their correction, and interleaved. */
function codewords(bytes, version) {
  const total = capacity(version);
  const bits = [];
  const put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  put(4, 4);
  put(bytes.length, version < 10 ? 8 : 16);
  for (const b of bytes) put(b, 8);
  put(0, Math.min(4, total * 8 - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xEC; bits.length < total * 8; pad ^= 0xEC ^ 0x11) put(pad, 8);
  const data = Array.from({ length: total }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((n, b) => (n << 1) | b, 0));

  const [ec, ...groups] = BLOCKS[version];
  const blocks = [];
  let at = 0;
  for (const [count, size] of groups) for (let i = 0; i < count; i++, at += size) blocks.push(data.slice(at, at + size));
  const checks = blocks.map((b) => correction(b, ec));
  const out = [];
  for (const set of [blocks, checks]) {
    for (let i = 0; i < Math.max(...set.map((b) => b.length)); i++) for (const b of set) if (i < b.length) out.push(b[i]);
  }
  return out;
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
  (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

/** How hard a pattern is to read; the mask with the lowest number is used (the four rules of the standard). */
function penalty(m) {
  const n = m.length;
  let score = 0; let dark = 0;
  const line = (get) => {
    let run = 0; let last = null; let text = '';
    for (let i = 0; i < n; i++) {
      const v = get(i);
      text += v ? '1' : '0';
      if (v === last) run += 1; else { run = 1; last = v; }
      if (run === 5) score += 3; else if (run > 5) score += 1;
    }
    for (let i = 0; i + 11 <= n; i++) if (['10111010000', '00001011101'].includes(text.slice(i, i + 11))) score += 40;
  };
  for (let i = 0; i < n; i++) { line((j) => m[i][j]); line((j) => m[j][i]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (m[y][x]) dark += 1;
    if (x + 1 < n && y + 1 < n && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3;
  }
  return score + Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
}

/** The QR code of a text: rows of true (dark) and false, without the white border (which must be 4 wide). */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let version = 1;
  while (version <= 10 && bytes.length * 8 + (version < 10 ? 12 : 20) > capacity(version) * 8) version += 1;
  if (version > 10) throw new Error('This text is too long for a QR code.');
  const n = version * 4 + 17;
  const m = Array.from({ length: n }, () => Array(n).fill(false));
  const fixed = Array.from({ length: n }, () => Array(n).fill(false));   // not for data, and never masked
  const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = !!dark; fixed[y][x] = true; } };

  // The three corner squares with their white edge, the small squares and the dotted lines
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  }
  const at = ALIGN[version];
  for (const cx of at) for (const cy of at) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === n - 7) || (cx === n - 7 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  if (version >= 7) {
    let rest = version;
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1F25);
    const bits = (version << 12) | rest;
    for (let i = 0; i < 18; i++) { const a = n - 11 + (i % 3); const b = Math.floor(i / 3); set(a, b, (bits >>> i) & 1); set(b, a, (bits >>> i) & 1); }
  }
  /** Which mask is used, twice, with its own error correction. Level M is 00 in the standard. */
  const format = (mask) => {
    let rest = mask;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const bits = ((mask << 10) | rest) ^ 0x5412;
    const bit = (i) => (bits >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
    set(8, n - 8, true);
  };
  format(0);   // marks its place as fixed

  // The data, in columns of two from the bottom right, going up and down
  const data = codewords(bytes, version);
  let i = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) for (const x of [right, right - 1]) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - step : step;
      if (!fixed[y][x] && i < data.length * 8) { m[y][x] = !!((data[i >>> 3] >>> (7 - (i & 7))) & 1); i += 1; }
    }
  }
  const flip = (mask) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[mask](x, y) === 0) m[y][x] = !m[y][x]; };
  let best = 0; let lowest = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    flip(mask); format(mask);
    const score = penalty(m);
    if (score < lowest) { lowest = score; best = mask; }
    flip(mask);
  }
  flip(best); format(best);
  return m;
}

/** The dark squares as one SVG path, with room for the white border: viewBox="0 0 size size". */
export function qrPath(rows, border = 4) {
  let d = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue;
      let w = 1;
      while (row[x + w]) w += 1;
      d += `M${x + border} ${y + border}h${w}v1h-${w}z`;
      x += w;
    }
  });
  return { d, size: rows.length + 2 * border };
}
