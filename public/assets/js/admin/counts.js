// Views and taps of a listing (listing_stats in the database), in words and as a small chart.
import { sb, must, manilaToday, addDays } from './sb.js';

export const DAYS_BACK = 30;
/** kind -> its name, in the order they are shown. 'view' is the page being opened; the rest are taps. */
export const KINDS = [['call', 'Call'], ['messenger', 'Messenger'], ['whatsapp', 'WhatsApp'], ['map', 'Map'],
  ['facebook', 'Facebook'], ['website', 'Website'], ['email', 'Email'], ['share', 'Share']];

const many = (n, one, more) => `${n.toLocaleString('en-PH')} ${n === 1 ? one : more}`;
/** { views: 120, taps: 14 } -> "120 views, 14 taps" */
export const countsText = ({ views, taps }) => `${many(views, 'view', 'views')}, ${many(taps, 'tap', 'taps')}`;

/** Map: listing id -> { views, taps } of the last 30 days. Listings without any are left out. */
export async function loadCounts(ids) {
  if (!ids.length) return new Map();
  const rows = await must(sb.rpc('admin_listing_counts', { p_ids: ids, p_days: DAYS_BACK }));
  return new Map(rows.map((r) => [r.business_id, { views: Number(r.views), taps: Number(r.taps) }]));
}

/** One listing, day by day: { views, taps, days: [{ day, views, taps }] (oldest first), kinds: [[name, n]] (most first) } */
export function perDay(rows, today, back = DAYS_BACK) {
  const days = Array.from({ length: back }, (_, i) => ({ day: addDays(today, i - back + 1), views: 0, taps: 0 }));
  const byDay = new Map(days.map((d) => [d.day, d]));
  const sums = {};
  for (const r of rows) {
    const d = byDay.get(r.day);
    if (!d) continue;
    if (r.kind === 'view') d.views += r.n; else { d.taps += r.n; sums[r.kind] = (sums[r.kind] || 0) + r.n; }
  }
  const total = (k) => days.reduce((sum, d) => sum + d[k], 0);
  return { views: total('views'), taps: total('taps'), days,
    kinds: KINDS.filter(([k]) => sums[k]).map(([k, name]) => [name, sums[k]]).sort((a, b) => b[1] - a[1]) };
}

export const loadDays = async (id, today = manilaToday()) => perDay(await must(sb.from('listing_stats').select('day,kind,n')
  .eq('business_id', id).gte('day', addDays(today, 1 - DAYS_BACK))), today);

/** For the owner: "In the last 30 days, 120 people..." It is a count of visits, so it says "times", not "people". */
export function ownerCounts({ views, taps }) {
  if (!views) return '';
  return `In the last ${DAYS_BACK} days your page was opened ${many(views, 'time', 'times')}`
    + `${taps ? `, and customers tapped your buttons (call, chat, map…) ${many(taps, 'time', 'times')}` : ''}.`;
}
