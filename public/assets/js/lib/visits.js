// "Views and taps": tells the database that a listing was opened, or that one of its buttons was used, so the owner
// can hear that the listing works. Only a number goes up (listing_stats): nothing about the visitor is sent or kept.
// Each kind counts once per listing per visit (browser tab).
import { rpc } from './api.js';

const KEY = 'kb-counted';
const ROBOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|lighthouse|headless/i;
let seen = null;

/** Robots do not count, and neither does the browser that is signed in to the admin. */
function counts() {
  if (navigator.webdriver || ROBOT.test(navigator.userAgent)) return false;
  try { return !Object.keys(localStorage).some((k) => /^sb-.+-auth-token/.test(k)); } catch { return true; }
}

export function countVisit(id, kind) {
  if (!counts()) return;
  if (!seen) {
    seen = new Set();
    try { JSON.parse(sessionStorage.getItem(KEY) || '[]').forEach((k) => seen.add(k)); } catch { /* storage blocked */ }
  }
  const key = `${id}:${kind}`;
  if (seen.has(key)) return;
  seen.add(key);
  try { sessionStorage.setItem(KEY, JSON.stringify([...seen])); } catch { /* storage blocked: this page remembers */ }
  // keepalive: a tap on Messenger leaves the page, and the count still arrives. A failure never bothers the visitor.
  rpc('count_visit', { p_business_id: id, p_kind: kind }, { keepalive: true }).catch(() => {});
}
