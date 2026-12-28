# Open now, real map, example page, Filipino

Date: 2026-12-28. Items 7 to 10 of the agreed list of improvements ("do the rest").

## Open now (Directory)

- A button beside the sort. On: only businesses that are open at this moment, Philippine time. It is
  in the page address (`?open=1`), so it survives a reload and can be shared.
- The database does the check, so counts and "Show more" stay right: `is_open_at(hours, at)` follows
  the same rules as the badge (`lib/hours.js`), and a test compares the two around every edge minute.
- A business without opening hours is left out while the button is on; the empty message says so.
- **Going live, in this order:** run `006_open_now_filter.sql` in Supabase, then push the website.
  The old website keeps working after 006. The new one only sends the extra setting when the button
  is on.

## Real map (business pages)

- Pictures from OpenStreetMap, placed by our own small script (`components/map.js`): no outside code,
  no key, no cookies. The security rules allow pictures from that one address and nothing else.
- Only for a listing with latitude and longitude (edit form in the admin). Without them, or when the
  map service does not answer, the drawing stays, and "Open in Maps" always works.
- Loaded only when the visitor scrolls near it. Zoom buttons, no dragging: on a phone a draggable map
  gets in the way of scrolling, and "Open in Maps" does the rest.
- The service is free, asks for the visible credit line, and gives no guarantee. If KapitBiz grows a
  lot, change `config.map` and the two security-rule lines to a paid map service.
- The Privacy page says that the map pictures come from OpenStreetMap.

## Example page (Packages)

- "See an example page" under the prices opens a real listing: the first one with photos, in the
  normal order (Featured first). With no listings the panel is not shown.

## English / Filipino

- A FIL / EN button in the header (from 350px wide) and both languages in the footer. The choice is
  remembered in the browser; the page reloads in the same place with the same filters.
- `i18n/fil.js` has the same keys as `en.js` (tested), plus the texts that live in the database:
  categories and package details. It is only downloaded by people who choose Filipino.
- Terms and Privacy stay in English, with a note, so there is one binding text. What owners write
  about their own business is not translated. The admin stays in English.

## Considered and not done

- Google Maps inside the page: needs a key and a billing account, and outside code on our pages.
- Separate Filipino addresses (`/fil/…`): better for Google later, but every page would exist twice.
- Automatic Filipino from the browser's language: people are surprised by it; they can choose.
