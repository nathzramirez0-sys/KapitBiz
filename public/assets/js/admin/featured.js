// Where a Featured listing may be shown first. Used by views/edit.js, tested in tests/featured.test.mjs.

/**
 * Metro Manila and a few independent cities belong to no province, so "Its whole province" would
 * never show their listing first anywhere (search_businesses matches on province_id).
 * hasProvince: true, false, or null while it is not known yet. Returns the problem to show, or ''.
 */
export function scopeProblem({ featured, scope, hasProvince, city }) {
  if (!featured || scope !== 'province' || hasProvince !== false) return '';
  return `${city} is not in a province, so "Its whole province" would have no effect. Choose the city or Nationwide.`;
}
