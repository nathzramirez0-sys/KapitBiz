/**
 * Opening hours and the "Open now" badge, always in Philippine time (Asia/Manila),
 * whatever time zone the visitor's phone is in.
 *
 * Stored format (businesses.hours):
 *   { "mon": [["08:00","17:00"]], "tue": [["08:00","12:00"],["13:00","17:00"]], "sun": [], "note": "..." }
 *   - a day with [] (or missing) is closed
 *   - "24:00" means midnight at the end of the day; ["00:00","24:00"] is open 24 hours
 *   - a range that ends before it starts (["18:00","02:00"]) runs past midnight
 */
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const SHORT = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };

export function toMinutes(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || '').trim());
  if (!m) return null;
  const h = Number(m[1]); const min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

/** { dayIndex: 0=Mon..6=Sun, minutes: minutes since midnight } in Manila. */
export function manilaNow(date = new Date(), timeZone = 'Asia/Manila') {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return { dayIndex: SHORT[get('weekday')], minutes: (Number(get('hour')) % 24) * 60 + Number(get('minute')) };
}

/** Valid ranges for one day as [[openMin, closeMin], ...]; close < open means it runs past midnight. */
export function rangesFor(hours, dayKey) {
  const list = hours && Array.isArray(hours[dayKey]) ? hours[dayKey] : [];
  return list
    .map((r) => [toMinutes(r?.[0]), toMinutes(r?.[1])])
    .filter(([o, c]) => o !== null && c !== null && o !== c)
    .sort((a, b) => a[0] - b[0]);
}

export function hasHours(hours) {
  return !!hours && DAYS.some((d) => rangesFor(hours, d).length > 0);
}

/**
 * Returns one of:
 *   { state: 'unknown' }
 *   { state: 'open', allDay: true }
 *   { state: 'open', closes: minutes }
 *   { state: 'closed', opens: minutes, inDays: 0|1|..., dayKey }
 *   { state: 'closed', opens: null }  (never opens)
 */
export function openStatus(hours, date = new Date(), timeZone = 'Asia/Manila') {
  if (!hasHours(hours)) return { state: 'unknown' };
  const { dayIndex, minutes } = manilaNow(date, timeZone);
  const today = DAYS[dayIndex];
  const yesterday = DAYS[(dayIndex + 6) % 7];

  // Still open from a range that started yesterday and runs past midnight?
  for (const [o, c] of rangesFor(hours, yesterday)) {
    if (c < o && minutes < c) return { state: 'open', closes: c };
  }
  for (const [o, c] of rangesFor(hours, today)) {
    if (o === 0 && c === 1440) {
      return { state: 'open', allDay: true };
    }
    if (c > o && minutes >= o && minutes < c) {
      // Closes at midnight but tomorrow opens at 00:00? Treat as still open, closing later.
      return { state: 'open', closes: c === 1440 ? 0 : c };
    }
    if (c < o && minutes >= o) return { state: 'open', closes: c };
  }
  // Closed: find the next opening time.
  for (const [o] of rangesFor(hours, today)) {
    if (o > minutes) return { state: 'closed', opens: o, inDays: 0, dayKey: today };
  }
  for (let i = 1; i <= 7; i++) {
    const key = DAYS[(dayIndex + i) % 7];
    const r = rangesFor(hours, key);
    if (r.length) return { state: 'closed', opens: r[0][0], inDays: i, dayKey: key };
  }
  return { state: 'closed', opens: null };
}

/** 480 -> "8:00 AM", 1440 -> "12:00 MN", 720 -> "12:00 NN" (Philippine style). */
export function formatTime(min) {
  const m = ((min % 1440) + 1440) % 1440;
  if (m === 0) return '12:00 MN';
  if (m === 720) return '12:00 NN';
  const h = Math.floor(m / 60); const mm = String(m % 60).padStart(2, '0');
  return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatRanges(ranges) {
  return ranges.map(([o, c]) => (o === 0 && c === 1440 ? '24h' : `${formatTime(o)} – ${formatTime(c)}`));
}
