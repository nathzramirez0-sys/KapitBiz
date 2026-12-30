// Distances for "Near me". Pure functions, unit-tested in Node.

const rad = (deg) => (deg * Math.PI) / 180;

/** Kilometres in a straight line between two { lat, lng } (haversine, the same as in search_businesses). */
export function distanceKm(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** What may leave the browser: the position rounded to about 1 km. */
export const roundSpot = ({ lat, lng }) => ({ lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100 });

/**
 * The database sorted these listings by the rounded position; this puts them in the exact order, with the exact
 * distance, without telling anyone the position itself.
 */
export function byDistance(rows, spot) {
  return rows.map((b) => ({ ...b, km: distanceKm(spot, { lat: Number(b.latitude), lng: Number(b.longitude) }) }))
    .sort((a, b) => a.km - b.km);
}
