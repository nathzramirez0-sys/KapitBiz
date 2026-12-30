// Where the visitor is, for "Near me". The browser's question comes only after a tap on the button. The position stays in this tab's memory; the
// search gets a rounded one (roundSpot in distance.js).
let spot = null;

export const canLocate = () => 'geolocation' in navigator;

/** Asks the browser (which asks the visitor the first time). Rejects with code 1 when the visitor says no. */
export const findMe = (timeout = 12000) => new Promise((resolve, reject) => {
  navigator.geolocation.getCurrentPosition(({ coords }) => { spot = { lat: coords.latitude, lng: coords.longitude }; resolve(spot); },
    reject, { enableHighAccuracy: false, timeout, maximumAge: 5 * 60 * 1000 });
});

/** For a page opened or reloaded with ?near=1: only if the visitor allowed it before. Never shows a question, and does not wait long. */
export async function findMeQuietly() {
  if (spot || !canLocate()) return spot;
  try {
    const { state } = await navigator.permissions.query({ name: 'geolocation' });
    return state === 'granted' ? await findMe(4000) : null;
  } catch { return null; }
}
