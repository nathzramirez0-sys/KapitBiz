// Admin: "Featured in its whole province" is refused for a city that has no province, and a package
// that disagrees with the Featured box is pointed out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scopeProblem, packageGap } from '../public/assets/js/admin/featured.js';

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

test('package and Featured box: says which way they disagree', () => {
  const featuredPkg = { name: 'Featured', allows_featured: true };
  const basic = { name: 'Basic', allows_featured: false };
  assert.equal(packageGap({ pkg: featuredPkg, featured: false }), 'missing', 'paid for a boost, gets none');
  assert.equal(packageGap({ pkg: basic, featured: true }), 'extra', 'gets a boost that is not in the package');
  assert.equal(packageGap({ pkg: featuredPkg, featured: true }), '');
  assert.equal(packageGap({ pkg: basic, featured: false }), '');
  assert.equal(packageGap({ pkg: undefined, featured: true }), '', 'no package chosen');
});
