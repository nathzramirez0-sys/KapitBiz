// Terms and Privacy: every {placeholder} in the text gets a value, no "[FILL IN]" blanks or
// PLACEHOLDER notices are left, and the "Draft" note shows only while config.contact still has
// the sample details.
import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../public/assets/js/i18n/en.js';
import { tHtml } from '../public/assets/js/i18n/index.js';
import { contactIsSample as legalIsDraft } from '../public/assets/js/config.js';

const FILLED = { owner: 'Juan dela Cruz', address: 'Lipa City, Batangas', phone: '0917 123 4567', payments: 'GCash' };

for (const key of ['terms', 'privacy']) {
  test(`${key}: all placeholders are filled and no blanks are left`, () => {
    const out = tHtml(`pages.${key}.html`, FILLED);
    assert.doesNotMatch(out, /\{\w+\}/, 'an unfilled {placeholder}');
    assert.doesNotMatch(out, /\[[A-Z]/, 'a [BLANK] left in the text');
    assert.doesNotMatch(out, /PLACEHOLDER/);
    assert.match(out, /Last updated: \d{1,2} \w+ \d{4}/);
    assert.match(out, /Juan dela Cruz/);
  });
}

test('legal pages: values from config are escaped', () => {
  const out = tHtml('pages.terms.html', { ...FILLED, owner: '<img src=x onerror=alert(1)>' });
  assert.doesNotMatch(out, /<img/);
  assert.match(out, /&lt;img/);
});

test('legal pages: the Draft note shows only while sample contact details remain', () => {
  const real = { email: 'juan@kapitbiz.ph', phone: '0917 123 4567', address: 'Lipa City, Batangas' };
  assert.equal(legalIsDraft(real), false);
  assert.equal(legalIsDraft({ ...real, address: '' }), true);
  assert.equal(legalIsDraft({ ...real, email: 'hello@example.com' }), true);
  assert.equal(legalIsDraft({ ...real, phone: '0900 000 0000' }), true);
  assert.ok(en.pages.legalDraft.includes('Draft'));
});
