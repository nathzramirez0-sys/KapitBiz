// A pasted menu -> names and prices. Pure functions, unit-tested in Node. What is not clearly a price stays in the
// name: a missing price is seen at once and typed in, a wrong one would be shown to customers.
const N = '\\d[\\d,]*(?:\\.\\d{1,2})?';
const SIGN = '(?:₱|php\\.?|p\\.?)\\s*';
// [from] one or more numbers (150-200, 150 to 200, 70/90) [per piece, /cup, / 250g]
const PRICE = new RegExp(`^(from\\s+)?((?:${SIGN})?${N}(?:\\s*(?:[-–—/]|\\sto\\s)\\s*(?:${SIGN})?${N})*)(\\s*(?:/\\s*\\d*\\s*[a-zñ]|\\sper\\s).*)?$`, 'i');
const LONGEST = 300;   // letters in a line; longer ones are not looked at

/** The text as a price, or null. after: what stands before it, 'sign' (between them, like " - " or ":") or 'space'. */
function asPrice(text, after) {
  const m = PRICE.exec(text);
  if (!m) return null;
  const [, from = '', main, tail = ''] = m;
  const nums = main.match(new RegExp(N, 'g')).map((s) => Number(s.replace(/,/g, '')));
  const peso = /[₱p]/i.test(main);
  const [first] = nums; const last = nums.at(-1);
  if (nums.length > 1) {   // a price from and to, not "for 2 - 350", "1/2" or "size 5-6"
    if (nums.some((n, i) => i && n <= nums[i - 1])) return null;
    if (!peso && (first < 20 || last > first * 10)) return null;
    if (after === 'space' && /\s[-–—]|[-–—]\s/.test(main)) return null;                 // "Room 201 - 500-700"
  } else if (!peso) {
    if (first < 20 && /^\s*\/\s*\d/.test(tail)) return null;                            // "1/2 kilo"
    if (after === 'space' && first < 10 && !/^\s*per\s/i.test(tail)) return null;       // "Buy 1 take 1"
  }
  const lone = nums.length === 1 && !from && !tail;   // a plain number gets its ₱ on the page (priceText)
  const plain = main.replace(new RegExp(SIGN, 'gi'), '');
  return { text: lone ? plain : from + plain.replace(new RegExp(N, 'g'), '₱$&') + tail, count: nums.length };
}

function parseLine(text) {
  const nameOnly = [text, ''];
  const result = (before, price) => {
    const name = before.replace(/[\s\-–—:=|.]+$/, '');
    return /\p{L}/u.test(name) ? [name, price] : nameOnly;   // a line of only numbers has no name
  };
  // 1. From the first peso sign: "Liempo 1/2 kilo ₱250", "Haircut Php. 150 - 200"
  const sign = new RegExp(`(^|[^a-zñ])${SIGN}\\d`, 'i').exec(text);
  let start = sign ? sign.index + sign[1].length : -1;
  if (sign) {
    start -= /from\s+$/i.exec(text.slice(0, start))?.[0].length ?? 0;
    const price = asPrice(text.slice(start), 'sign');
    if (price) return result(text.slice(0, start), price.text);
  }
  // 2. After a sign that stands between a name and a price: "Sisig - 180", "Puso: 10 per piece", "Bulalo .... 350"
  for (const m of text.matchAll(/\t|\.{2,}|[:=|]|\s[-–—]\s?|[-–—]\s/g)) {
    const before = text.slice(0, m.index); const rest = text.slice(m.index + m[0].length).trim();
    const digit = /\d\s*$/.test(before);
    if (m[0] === ':' && digit && /^\d/.test(text.slice(m.index + 1))) continue;          // 10:30
    const price = asPrice(rest, 'sign');
    if (price && !(digit && /[-–—]/.test(m[0]) && price.count > 1)) return result(before, price.text);   // "size 36 - 40 - 350"
  }
  // 3. With a peso sign, but more words after it: "Sisig ₱180 only"
  if (sign) return result(text.slice(0, start), text.slice(start).replace(new RegExp(`^(from\\s+)?${SIGN}`, 'i'), '$1₱'));
  // 4. After a space, or a dash without spaces: "Lechon belly 850", "Haircut 150-200", "Sisig-180"
  for (const m of text.matchAll(/ /g)) {
    const price = asPrice(text.slice(m.index + 1), 'space');
    if (price) return result(text.slice(0, m.index), price.text);
  }
  const m = /^(.*[^\d\s])[-–—](\d[\d,.]*)$/.exec(text);
  return m && Number(m[2].replace(/,/g, '')) >= 20 ? result(m[1], m[2]) : nameOnly;      // not "Vitamin B-12"
}

/** One line -> { name, price }; null when there is nothing in it. */
export function parsePriceLine(line) {
  if (line.length > LONGEST) return line.trim() ? { name: line.trim(), price: '' } : null;
  const text = line.replace(/^\s*[•*·▪●-]\s*/, '').replace(/[\s,;]+$/, '').trim().replace(/\s{2,}/g, '\t');   // (a wide gap is like a tab)
  if (!text) return null;
  const [name, price] = parseLine(text).map((s) => s.replace(/\s+/g, ' ').trim());
  return { name, price };
}
