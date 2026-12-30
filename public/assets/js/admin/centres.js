// Where "Pick on the map" starts for a town: near the capital of its province (or Metro Manila). Roughly, on purpose:
// it only saves you from dragging the map across the whole country. The keys are the area_slug of the places.
const CENTRES = {
  abra: [17.6, 120.62], 'agusan-del-norte': [8.95, 125.54], 'agusan-del-sur': [8.6, 125.91], aklan: [11.7, 122.36], albay: [13.15, 123.73],
  antique: [10.75, 121.94], apayao: [18.02, 121.17], aurora: [15.76, 121.56], barmm: [7.2, 124.6], basilan: [6.7, 121.97], bataan: [14.68, 120.54],
  batanes: [20.45, 121.97], batangas: [13.76, 121.06], benguet: [16.41, 120.6], biliran: [11.56, 124.4], bohol: [9.65, 123.86], bukidnon: [8.15, 125.13],
  bulacan: [14.85, 120.81], cagayan: [17.61, 121.73], 'camarines-norte': [14.11, 122.96], 'camarines-sur': [13.62, 123.19], camiguin: [9.25, 124.72],
  capiz: [11.58, 122.75], catanduanes: [13.58, 124.23], cavite: [14.33, 120.94], cebu: [10.32, 123.89], cotabato: [7.01, 125.09],
  'davao-de-oro': [7.6, 125.97], 'davao-del-norte': [7.45, 125.81], 'davao-del-sur': [7.07, 125.61], 'davao-occidental': [6.41, 125.61],
  'davao-oriental': [6.95, 126.22], 'dinagat-islands': [10.13, 125.61], 'eastern-samar': [11.61, 125.43], guimaras: [10.6, 122.59], ifugao: [16.8, 121.12],
  'ilocos-norte': [18.2, 120.59], 'ilocos-sur': [17.57, 120.39], iloilo: [10.7, 122.56], isabela: [17.15, 121.89], kalinga: [17.41, 121.44],
  'la-union': [16.62, 120.32], laguna: [14.28, 121.42], 'lanao-del-norte': [8.23, 124.24], 'lanao-del-sur': [8, 124.29], leyte: [11.24, 125],
  'maguindanao-del-norte': [7.22, 124.25], 'maguindanao-del-sur': [6.9, 124.5], marinduque: [13.45, 121.84], masbate: [12.37, 123.62],
  'metro-manila': [14.58, 121.03], 'misamis-occidental': [8.49, 123.8], 'misamis-oriental': [8.48, 124.65], 'mountain-province': [17.09, 120.98],
  'negros-occidental': [10.68, 122.95], 'negros-oriental': [9.31, 123.31], 'northern-samar': [12.5, 124.64], 'nueva-ecija': [15.49, 120.97],
  'nueva-vizcaya': [16.48, 121.15], 'occidental-mindoro': [13.22, 120.6], 'oriental-mindoro': [13.41, 121.18], palawan: [9.74, 118.74],
  pampanga: [15.03, 120.69], pangasinan: [16.02, 120.23], quezon: [13.94, 121.61], quirino: [16.51, 121.52], rizal: [14.59, 121.18],
  romblon: [12.58, 122.27], samar: [11.78, 124.88], sarangani: [6.1, 125.29], siquijor: [9.21, 123.52], sorsogon: [12.97, 124.01],
  'south-cotabato': [6.5, 124.85], 'southern-leyte': [10.13, 124.84], 'sultan-kudarat': [6.63, 124.6], sulu: [6.05, 121], 'surigao-del-norte': [9.79, 125.49],
  'surigao-del-sur': [9.08, 126.2], tarlac: [15.48, 120.6], 'tawi-tawi': [5.03, 119.77], zambales: [15.33, 119.98], 'zamboanga-del-norte': [8.59, 123.34],
  'zamboanga-del-sur': [7.83, 123.44], 'zamboanga-peninsula': [6.7, 121.97], 'zamboanga-sibugay': [7.78, 122.59],
};

/** { lat, lng, zoom } to start with; the whole country when the town is not chosen yet or its area is new. */
export function startView(areaSlug) {
  const c = Object.hasOwn(CENTRES, areaSlug ?? '') ? CENTRES[areaSlug] : null;
  return c ? { lat: c[0], lng: c[1], zoom: 11 } : { lat: 12.2, lng: 122.6, zoom: 5 };
}

/** Is this spot in or around the Philippines? A swapped or mistyped number usually is not. */
export const inPhilippines = ({ lat, lng }) => lat >= 4 && lat <= 21.5 && lng >= 116 && lng <= 127.5;

/** "10.3157, 123.8854" as Google Maps copies it -> { lat, lng }; null for anything else. */
export function parseSpot(text) {
  const m = /^\(?\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/.exec(String(text).trim());
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
