// Rules for Featured listings. Used by views/edit.js and views/renew.js, tested in tests/featured.test.mjs.

/**
 * Metro Manila and a few independent cities belong to no province, so "Its whole province" would
 * never show their listing first anywhere (search_businesses matches on province_id).
 * hasProvince: true, false, or null while it is not known yet. Returns the problem to show, or ''.
 */
export function scopeProblem({ featured, scope, hasProvince, city }) {
  if (!featured || scope !== 'province' || hasProvince !== false) return '';
  return `${city} is not in a province, so "Its whole province" would have no effect. Choose the city or Nationwide.`;
}

/**
 * The package and the listing's Featured box are saved separately, so they can disagree.
 * 'missing': the package includes a boost, but Featured is not ticked, so the owner gets none.
 * 'extra': Featured is ticked, but the package does not include it. '' when they agree.
 */
export function packageGap({ pkg, featured }) {
  if (!pkg || !!pkg.allows_featured === !!featured) return '';
  return pkg.allows_featured ? 'missing' : 'extra';
}
