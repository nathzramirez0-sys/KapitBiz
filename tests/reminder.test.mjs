// The "Reminded on" note of listings that are about to expire (Expiring page and dashboard).
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= {};   // the admin files look for window.supabase when they load
const { remindedOn, remindedText } = await import('../public/assets/js/admin/due.js');

const listing = (expires_at, note) => ({ expires_at, private: note });

test('a reminder counts only for the expiry date it was about', () => {
  const note = { reminded_on: '2026-12-20', reminded_for: '2027-01-05' };
  assert.equal(remindedOn(listing('2027-01-05', note)), '2026-12-20');
  assert.equal(remindedOn(listing('2027-01-05', [note])), '2026-12-20', 'the database may answer with a list');
  assert.equal(remindedOn(listing('2028-01-05', note)), null, 'renewed since then');
  assert.equal(remindedOn(listing('2027-01-05', { reminded_on: null, reminded_for: null })), null);
  assert.equal(remindedOn(listing('2027-01-05', null)), null, 'no private details yet');
});

test('the reminder text: today, yesterday, then days', () => {
  assert.equal(remindedText('2026-12-28', '2026-12-28'), 'Reminded today');
  assert.equal(remindedText('2026-12-27', '2026-12-28'), 'Reminded yesterday');
  assert.match(remindedText('2026-12-20', '2026-12-28'), /^Reminded 8 days ago, on .*20.*2026$/);
});
