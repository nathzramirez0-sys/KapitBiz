// The Trusted Types policy (lib/trusted.js) and the two HTML sinks that use it (mount/append in
// lib/html.js), without a trustedTypes global (Node, Safari, Firefox) and with a fake one that
// behaves like Chrome's: sinks refuse plain strings and a policy name can be used only once.
// Runs in its own process, so the fake global is set before the modules load.
import test from 'node:test';
import assert from 'node:assert/strict';

const LIB = '../public/assets/js/lib/';

/** A stand-in for an element whose sinks record what they got. */
const sinkEl = (accept = () => true) => {
  const got = [];
  return {
    got,
    set innerHTML(v) { if (!accept(v)) throw new TypeError('This document requires TrustedHTML'); got.push(['innerHTML', v]); },
    insertAdjacentHTML(where, v) { if (!accept(v)) throw new TypeError('This document requires TrustedHTML'); got.push([where, v]); },
  };
};

test('without trustedTypes: plain checked strings, non-strings and non-JSON refused', async () => {
  assert.equal(globalThis.trustedTypes, undefined);
  const tt = await import(`${LIB}trusted.js?no-trusted-types`);
  assert.equal(tt.POLICY_NAME, 'kapitbiz');
  assert.equal(tt.createPolicy(), null);
  assert.equal(tt.trustedHTML('<b>x</b>'), '<b>x</b>');
  assert.equal(tt.trustedHTML(''), '');
  for (const bad of [null, undefined, 1, {}, ['<b>'], { toString: () => '<img src=x onerror=alert(1)>' }]) {
    assert.throws(() => tt.trustedHTML(bad), TypeError);
    assert.throws(() => tt.trustedScript(bad), TypeError);
  }
  const json = JSON.stringify({ '@type': 'LocalBusiness', name: '</script><script>alert(1)</script>' });
  assert.equal(tt.trustedScript(json), json);
  for (const code of ['alert(1)', 'fetch("//x")', '{"a":1};alert(1)', '']) assert.throws(() => tt.trustedScript(code), TypeError);
});

class FakeTrustedHTML { constructor(s) { this.s = s; } toString() { return this.s; } }
class FakeTrustedScript { constructor(s) { this.s = s; } toString() { return this.s; } }

test('with trustedTypes: one "kapitbiz" policy, HTML and JSON only, no script URLs', async () => {
  const made = [];
  globalThis.trustedTypes = {
    createPolicy(name, rules) {
      if (made.some((p) => p.name === name)) throw new TypeError(`Policy ${name} already exists`);
      made.push({ name, rules });
      return {
        createHTML: (s) => new FakeTrustedHTML(rules.createHTML(s)),
        createScript: (s) => new FakeTrustedScript(rules.createScript(s)),
      };
    },
  };
  try {
    const { html, mount, append } = await import(`${LIB}html.js`);
    const tt = await import(`${LIB}trusted.js`);
    assert.deepEqual(made.map((p) => p.name), ['kapitbiz'], 'created once, at load');
    assert.deepEqual(Object.keys(made[0].rules).sort(), ['createHTML', 'createScript'], 'no createScriptURL');
    assert.throws(() => tt.createPolicy(), /already exists/, 'a second policy with the name fails');

    const h = tt.trustedHTML('<p>ok</p>');
    assert.ok(h instanceof FakeTrustedHTML);
    assert.equal(String(h), '<p>ok</p>');
    assert.throws(() => tt.trustedHTML(42), TypeError);
    assert.ok(tt.trustedScript('{"a":1}') instanceof FakeTrustedScript);
    assert.throws(() => tt.trustedScript('alert(1)'), TypeError);

    // mount/append hand the sinks TrustedHTML, never a plain string
    const el = sinkEl((v) => v instanceof FakeTrustedHTML);
    const name = '<img src=x onerror=alert(1)>';
    assert.equal(mount(el, html`<h2>${name}</h2>`), el);
    append(el, html`${['a', 'b'].map((x) => html`<li>${x}</li>`)}`);
    assert.deepEqual(el.got.map(([k, v]) => [k, String(v)]), [
      ['innerHTML', '<h2>&lt;img src=x onerror=alert(1)&gt;</h2>'],
      ['beforeend', '<li>a</li><li>b</li>'],
    ]);
  } finally {
    delete globalThis.trustedTypes;
  }
});

test('mount/append escape anything that is not html`` (a plain string shows as text)', async () => {
  const { html, raw, mount, append } = await import(`${LIB}html.js`);
  const el = sinkEl();
  mount(el, '<img src=x onerror=alert(1)>');
  mount(el, '');
  mount(el, null);
  mount(el, raw('<b>mine</b>'));
  append(el, 7);
  append(el, [html`<i>a</i>`, '<i>b</i>']);
  assert.deepEqual(el.got.map(([k, v]) => [k, String(v)]), [
    ['innerHTML', '&lt;img src=x onerror=alert(1)&gt;'],
    ['innerHTML', ''],
    ['innerHTML', ''],
    ['innerHTML', '<b>mine</b>'],
    ['beforeend', '7'],
    ['beforeend', '<i>a</i>&lt;i&gt;b&lt;/i&gt;'],
  ]);
});
