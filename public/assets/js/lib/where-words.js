// Words that only say where: "lechon near me", "hotel in Bohol", "lechon malapit sa akin". The database looks for
// every word it gets inside a listing, and no listing says "near", so these words must not reach it.

/** Ways to say "near me", as words. The longest one that fits counts. */
const NEAR_ME = ['near me', 'near to me', 'nearme', 'near here', 'near my location', 'near my place', 'near by', 'nearby', 'nearest to me', 'nearest',
  'close to me', 'close by', 'closest to me', 'closest', 'around me', 'around here',
  'malapit sa akin', 'malapit sa kin', 'malapit sakin', 'malapit saken', 'malapit sa amin', 'malapit samin', 'malapit dito', 'malapit rito',
  'malapit lang', 'malapit', 'pinakamalapit sa akin', 'pinakamalapit']
  .map((phrase) => phrase.split(' ')).sort((a, b) => b.length - a.length);
const NEAR = new Set(['near', 'around', 'malapit']);              // "lechon near Cebu"
const BETWEEN = new Set(['in', 'at', 'sa', 'na', 'the']);               // only between other words: "SA Motors" and "Drive In" are names
// Little words that go together with a "near me": "lechon na malapit sa akin", "near me in Cebu"
const BEFORE = new Set(['na', 'sa', 'the']);
const AFTER = new Set(['na', 'sa', 'in', 'at']);

const wordsOf = (text) => String(text ?? '').trim().split(/\s+/).filter(Boolean);
const plain = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');   // "Me?" and "'kin" too

/** What was typed, without a "near me" in it: { q, near }. near: it was there. */
export function splitNear(text) {
  const words = wordsOf(text);
  const keys = words.map(plain);
  const kept = [];
  for (let i = 0; i < words.length;) {
    // ("malapit sa Cebu" is near a place)
    const phrase = NEAR_ME.find((p) => p.every((w, j) => keys[i + j] === w) && !(p.at(-1) === 'malapit' && keys[i + 1] === 'sa'));
    if (!phrase) { kept.push(words[i]); i += 1; continue; }
    if (kept.length && BEFORE.has(plain(kept.at(-1)))) kept.pop();
    i += phrase.length;
    if (AFTER.has(keys[i])) i += 1;
  }
  return kept.length === words.length ? { q: String(text ?? '').trim(), near: false } : { q: kept.join(' '), near: true };
}

/** Is it only a "near me"? */
export function onlyNear(text) {
  const { q, near } = splitNear(text);
  return near && !q;
}

/** The words to look for. When all of them only say where, they stay as they are. */
export function searchWords(q) {
  const words = wordsOf(q);
  const kept = words.filter((word, i) => {
    const key = plain(word);
    return !(NEAR.has(key) || (BETWEEN.has(key) && i > 0 && i < words.length - 1));
  });
  return (kept.length ? kept : words).join(' ');
}
