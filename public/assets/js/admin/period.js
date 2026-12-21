// Which days a payment covers. Pure date rules ('YYYY-MM-DD' strings, which compare as dates), used
// by views/renew.js and tested in tests/period.test.mjs.

const later = (a, b) => (a && a > b ? a : b);

/**
 * The date the paid months are counted from.
 * First payment (nothing recorded yet): today, or the start date if that is later. The expiry date a
 * new listing already has is only a suggestion, so counting from it would give the time twice.
 * Renewal: the current expiry date, so no paid days are lost, or today if it already passed.
 */
export function countFrom({ first, today, startsAt, expiresAt }) {
  return later(first ? startsAt : expiresAt, today);
}

/**
 * The first day a payment covers, or null to keep what the database works out by itself (the day
 * after the old expiry date, which is right only when a renewal adds time after it).
 */
export function periodStart({ first, today, startsAt, expiresAt, newExpiry }) {
  if (first) return later(startsAt, today);
  return expiresAt && newExpiry <= expiresAt ? today : null;
}
