# Fourteen additions: helping owners renew, helping visitors find

Date: 2026-12-30. All 14 items of the agreed list ("build all").

## 1. Views and taps per listing

- New private table `listing_stats`: one number per listing, day and kind (view, call, messenger, whatsapp,
  facebook, website, email, map, share). No visitor data of any sort is stored: no IP address, no device, no cookie.
- Visitors can only call `count_visit(listing, kind)`. It ignores unknown kinds and listings that are not live, and
  stops at 2,000 per listing, day and kind. A determined person could still inflate a number, so it is a guide, not
  an audit. The admin guide says so.
- The browser counts each kind once per listing per visit (tab). Not counted: search robots, automated browsers, the
  Preview tab, and a browser that is signed in to the admin.
- Shown in the admin: on the listing (last 30 days, with a text to copy for the owner), under each name in Listings,
  and in the renewal reminder. One line in the Privacy page.

## 2. QR poster

- `/admin/poster?b=<slug>`: an A4 page with the name, the QR code and the address. Print, or download the QR code as
  a picture. It reads the public listing only, so it needs no sign-in and works for live listings only.
- Own small QR encoder (`admin/qr.js`), no outside library or service.

## 3. Map picker

- One pannable map (`components/tile-map.js`) used by the picker and the Directory map. Same OpenStreetMap pictures
  and credit as before, loaded only when the map is opened.
- Tap to place the pin, or "I'm at the shop now" (asks the device). It starts at the saved spot, else at the middle of
  the town's province. The two number boxes stay, and pasting "10.3157, 123.8854" fills both.

## 4. What's missing

- Photos, opening hours, map location, short description, a phone or chat. The same rule in the database
  (`missing_info()`: filter and count) and in the form (`admin/missing.js`: live while typing). A test compares them.

## 5. Near me

- The device's position stays in the browser. Only a rounded one (2 decimals, about 1 km) is sent, in the request
  body, never in the address bar, and it is not stored. The list is then put in exact order in the browser.
- Only listings with a map location. "Featured first" does not apply here: nearest is nearest.
- `Permissions-Policy` changes from `geolocation=()` to `geolocation=(self)`.
- "lechon near me" typed as a search (also "nearby", "malapit sa akin", or as the place) looks for "lechon" with Near me on
  (`lib/where-words.js`). It never makes the browser ask: without an earlier permission a line says to tap Near me. If
  nothing that matches has a map location, the matches are shown in the normal order.
- Words that only say where ("in", "sa", "near") are not sent to the search: it wants every word inside the listing.

## 6. Suggestions

- Matching categories, services (tags) and businesses. No new database function. The keyboard behaviour is shared
  with the place search (`components/combo.js`).

## 7. Favourites

- A heart on the cards and the business page. Ids kept in the visitor's own browser (at most 100). Page `/saved`.
  On phones it takes the place of About in the bottom bar; About moves to the footer.

## 8. Map in the Directory

- List or Map, same filters. Up to 300 listings; pins that touch are grouped with a number. A tap on a pin shows the
  business under the map. It says how many results have no map location.

## 9 and 10. Price list and notice

- `price_list`: up to 60 rows of name and price (free text, so "from ₱500" works). Names are searchable.
- `notice` (160 characters) with an optional last day. The database stops sending it after that day.

## 11. Dark mode

- Follows the device, with a switch in the footer (and the admin menu): Auto, Light, Dark. `theme.js` is a small
  blocking file, because the security rules allow no inline script and the page must not flash white.

## 12, 13, 14

- "New" for 14 days after a listing was added.
- Arrows on the category row for mouse users, instead of the grey scrollbar.
- Crop and rotate on every photo, in a dialog. A photo uploaded in the same visit is cropped from the original file,
  so it stays sharp; an older one from the saved picture. The old files are deleted after the new ones are saved.

## Going live, in this order

1. Run `008_sell_and_find.sql` in Supabase. The old website keeps working with it.
2. Push the website.
