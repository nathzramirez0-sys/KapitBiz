// Island group (Luzon / Visayas / Mindanao) of a region, worked out from the region name,
// because browse_areas() has no island column. Pure function, so it is unit-tested in Node.
// Unknown or new regions fall back to Luzon, the group with the most regions.
export const ISLANDS = ['luzon', 'visayas', 'mindanao'];

export function islandOf(regionName) {
  const r = String(regionName || '').toLowerCase();
  if (/visayas|negros/.test(r)) return 'visayas';
  if (/mindanao|zamboanga|davao|soccsksargen|caraga|barmm|bangsamoro|cotabato|sulu|lanao/.test(r)) return 'mindanao';
  return 'luzon';
}
