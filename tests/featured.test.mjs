// Admin > edit form: "Featured in its whole province" is refused for a city that has no province.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scopeProblem } from '../public/assets/js/admin/featured.js';

const pasig = { featured: true, scope: 'province', hasProvince: false, city: 'Pasig City' };

test('featured in a province that does not exist is a problem, and names the city', () => {
  assert.match(scopeProblem(pasig), /^Pasig City is not in a province/);
});

test('no problem when it works, is not featured, or is not known yet', () => {
  assert.equal(scopeProblem({ ...pasig, hasProvince: true }), '');
  assert.equal(scopeProblem({ ...pasig, scope: 'city' }), '');
  assert.equal(scopeProblem({ ...pasig, scope: 'nationwide' }), '');
  assert.equal(scopeProblem({ ...pasig, featured: false }), '');
  assert.equal(scopeProblem({ ...pasig, hasProvince: null }), '', 'views/edit.js looks it up before saving');
});
