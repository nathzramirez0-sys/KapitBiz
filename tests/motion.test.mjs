// Unit tests for the pure helpers of lib/motion.js (the DOM parts are checked in a browser).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inView, staggerSteps, boxIn, motionOK } from '../public/assets/js/lib/motion.js';

test('inView: partly visible counts, outside or empty does not', () => {
  const r = (top, height, width = 100) => ({ top, bottom: top + height, height, width });
  assert.equal(inView(r(0, 50), 800), true);
  assert.equal(inView(r(790, 50), 800), true);      // peeking in at the bottom
  assert.equal(inView(r(-40, 50), 800), true);      // still showing at the top
  assert.equal(inView(r(800, 50), 800), false);     // just below the fold
  assert.equal(inView(r(-50, 50), 800), false);     // scrolled past
  assert.equal(inView(r(0, 0, 0), 800), false);     // display: none (hidden section)
});

test('staggerSteps: per parent, capped at max - 1 steps', () => {
  const a = {}; const b = {};
  assert.deepEqual(staggerSteps([a, a, a, b, a, b]), [0, 1, 2, 0, 3, 1]);
  assert.deepEqual(staggerSteps(Array(9).fill(a)), [0, 1, 2, 3, 4, 5, 5, 5, 5]);
  assert.deepEqual(staggerSteps([a, a, a], 2), [0, 1, 1]);
  assert.deepEqual(staggerSteps([]), []);
});

test('boxIn: item box in the host content box, scroll and border included', () => {
  const host = { left: 10, top: 700, width: 351, height: 66 };
  const item = { left: 120.5, top: 712, width: 48, height: 28 };
  assert.deepEqual(boxIn(item, host, { clientLeft: 1, clientTop: 1 }), { x: 109.5, y: 11, w: 48, h: 28 });
  // a horizontally scrolled strip: the item moved left on screen, its place in the strip did not
  assert.deepEqual(boxIn({ ...item, left: -79.5 }, host, { scrollLeft: 200, clientLeft: 1, clientTop: 1 }), { x: 109.5, y: 11, w: 48, h: 28 });
  assert.deepEqual(boxIn(item, host), { x: 110.5, y: 12, w: 48, h: 28 });
});

test('motionOK without matchMedia (no browser): motion allowed, nothing throws', () => {
  assert.equal(motionOK(), true);
});
