// speakLater() (components/layout.js): a live region whose text was set off the page (the place
// page builds its results there, then moves them in) is read out once it is on the page. Its text
// is hidden from screen readers at first and shown to them later; on screen nothing changes.
// The real announcement is checked in a browser; this checks the DOM steps with a tiny fake DOM.
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { speakLater } from '../public/assets/js/components/layout.js';

// Elements are Nodes; text nodes are plain strings. replaceWith() on a node without a parent does
// nothing, as in the DOM.
class Node {
  constructor(tag) { this.tag = tag; this.attrs = new Map(); this.kids = []; this.parent = null; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.get(k) ?? null; }
  replaceChildren(...nodes) {
    for (const k of this.kids) if (k instanceof Node) k.parent = null;
    this.kids = nodes.filter((n) => n !== '');
    for (const k of this.kids) if (k instanceof Node) k.parent = this;
  }
  replaceWith(...nodes) {
    if (!this.parent) return;
    const p = this.parent; const kids = [...p.kids]; kids.splice(kids.indexOf(this), 1, ...nodes);
    p.replaceChildren(...kids);
  }
  get textContent() { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); }
  set textContent(v) { this.replaceChildren(String(v)); }
}
globalThis.document = { createElement: (tag) => new Node(tag) };

/** What a screen reader gets: the text outside aria-hidden="true" subtrees. */
const spoken = (n) => (typeof n === 'string' ? n
  : n.getAttribute('aria-hidden') === 'true' ? '' : n.kids.map(spoken).join(''));

const countLine = (text) => { const p = new Node('p'); p.setAttribute('aria-live', 'polite'); p.textContent = text; return p; };

test('the text stays on screen, is hidden from screen readers, then shown to them', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = countLine('Showing 6 of 20 businesses');
  speakLater(p);
  assert.equal(p.textContent, 'Showing 6 of 20 businesses');   // on screen: unchanged
  assert.equal(spoken(p), '');                                   // the region goes on the page empty
  t.mock.timers.tick(350);                                       // Chromium's longest batching delay
  assert.equal(spoken(p), '');
  t.mock.timers.tick(150);
  assert.equal(spoken(p), 'Showing 6 of 20 businesses');         // ...then its text changes: read out
  assert.deepEqual(p.kids, ['Showing 6 of 20 businesses']);      // as plain text again (a new text node)
});

test('a newer text set in the meantime wins', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = countLine('Showing 6 of 20 businesses');
  speakLater(p);
  p.textContent = 'Showing 12 of 20 businesses';                 // e.g. "Load more" right away
  t.mock.timers.tick(1000);
  assert.equal(p.textContent, 'Showing 12 of 20 businesses');
  assert.equal(spoken(p), 'Showing 12 of 20 businesses');
});

test('nothing to say: an empty line or none at all is left alone', () => {
  const timer = mock.method(globalThis, 'setTimeout');
  const p = countLine('');
  speakLater(p);
  speakLater(null);
  assert.equal(p.kids.length, 0);
  assert.equal(timer.mock.callCount(), 0);
  timer.mock.restore();
});
