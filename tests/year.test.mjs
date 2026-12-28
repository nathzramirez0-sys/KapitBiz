// The numbers behind the year chart in Payments, and the order of photos after a drag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { byMonth, scaleTop } from '../public/assets/js/admin/year.js';
import { moved } from '../public/assets/js/admin/sortable.js';

test('byMonth: twelve months, exact centavos, other years left out', () => {
  const months = byMonth(2026, [
    { paid_on: '2026-01-31', amount_php: '499.10' }, { paid_on: '2026-01-01', amount_php: 0.2 },
    { paid_on: '2026-12-31', amount_php: 1499 }, { paid_on: '2025-12-31', amount_php: 5 },
  ]);
  assert.equal(months.length, 12);
  assert.deepEqual(months[0], { month: '2026-01', total: 499.3, count: 2 });
  assert.deepEqual(months[1], { month: '2026-02', total: 0, count: 0 });
  assert.deepEqual(months[11], { month: '2026-12', total: 1499, count: 1 });
});

test('scaleTop: a round number that is never below the highest month', () => {
  assert.deepEqual([0, 1, 499, 1000, 1499, 2001, 9500].map(scaleTop), [100, 1, 500, 1000, 2000, 4000, 10000]);
  for (let n = 0.5; n < 3e6; n = n * 1.37 + 1) assert.ok(scaleTop(n) >= n, `the top is below ${n}`);
});

test('moved: one item changes place, the others keep their order', () => {
  assert.deepEqual(moved(['a', 'b', 'c', 'd'], 2, 0), ['c', 'a', 'b', 'd']);
  assert.deepEqual(moved(['a', 'b', 'c', 'd'], 0, 3), ['b', 'c', 'd', 'a']);
  assert.deepEqual(moved(['a', 'b'], 0, 1), ['b', 'a']);
});
