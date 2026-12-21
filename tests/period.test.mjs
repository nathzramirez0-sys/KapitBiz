// Admin > Renew / payment: a first payment is counted from today, a renewal from the current expiry,
// and the period shown in Payments never ends before it starts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { countFrom, periodStart } from '../public/assets/js/admin/period.js';

const today = '2026-12-21';

test('first payment: counted from today, not from the suggested expiry of a new listing', () => {
  assert.equal(countFrom({ first: true, today, startsAt: '2026-12-21', expiresAt: '2027-12-21' }), today);
  assert.equal(countFrom({ first: true, today, startsAt: '2026-12-01', expiresAt: '2027-12-01' }), today, 'a Draft made weeks ago');
  assert.equal(countFrom({ first: true, today, startsAt: null, expiresAt: null }), today);
  assert.equal(countFrom({ first: true, today, startsAt: '2027-01-10', expiresAt: '2028-01-10' }), '2027-01-10', 'opens later');
});

test('renewal: counted from the current expiry, or today if it passed', () => {
  assert.equal(countFrom({ first: false, today, startsAt: '2026-01-02', expiresAt: '2027-01-02' }), '2027-01-02');
  assert.equal(countFrom({ first: false, today, startsAt: '2025-12-01', expiresAt: '2026-12-01' }), today);
  assert.equal(countFrom({ first: false, today, startsAt: null, expiresAt: null }), today);
});

test('period: starts on the day the paid time starts', () => {
  const start = (o) => periodStart({ today, startsAt: '2026-12-21', expiresAt: '2027-12-21', newExpiry: '2027-12-21', ...o });
  assert.equal(start({ first: true }), today);
  assert.equal(start({ first: true, startsAt: '2027-01-10', newExpiry: '2028-01-10' }), '2027-01-10');
  assert.equal(start({ first: false }), today, 'payment only, for example an upgrade: expiry unchanged');
  assert.equal(start({ first: false, newExpiry: '2027-06-01' }), today, 'a shorter date picked by hand');
  assert.equal(start({ first: false, newExpiry: '2028-12-21' }), null, 'normal renewal: the database value is right');
  assert.equal(start({ first: false, expiresAt: '2026-12-01', newExpiry: '2027-12-21' }), null);
  assert.equal(start({ first: false, expiresAt: null }), null);
});
