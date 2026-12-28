# Admin extras, two-step login, own web address

Date: 2026-12-28. Items 12 to 17 of the agreed list ("build the admin extras, and the optional").

## Photos: Make cover, and dragging

- "Make cover" on every photo but the first. The first photo is still the cover, as visitors see it.
- Dragging starts only on the dots under a photo (`admin/sortable.js`), so a finger anywhere else still
  scrolls the page. The arrows stay: they are the way for keyboards and screen readers.
- The order saves by itself, once per move. After a failed save the list shows what is really saved.

## Payments: the year

- Twelve bars, each a link to its month; the total of the year beside the total of the month.
- Plain HTML and CSS, no chart library. One colour; the chosen month is darker, underlined and bold.
- Sample payments count, as they already did in the month total, and the chart says how many there are.

## "Reminded on"

- Two private columns in `business_private`: the day of the reminder, and the expiry date it was about.
  The note shows only while that is still the expiry date, so a renewal clears it without extra code.
- Copy reminder and Email set it. We can't see whether a message was really sent, so it can be removed;
  after a call or text it can be set by hand.

## Copy this listing

- Opens "Add a business" filled in (`#/listings/new?from=<id>`). Saved only by "Create listing".
- Not copied: town, address, map location, photos, dates, Featured, notes, payments, consent. Consent is
  for one page (Data Privacy Act), so the owner is asked again.

## Two-step login

- Supabase's own authenticator-app login (TOTP): free, no text messages. Turned on by the admin in Settings.
- The database enforces it: `is_admin()` wants a session with the code (`aal2`) once the account has a
  confirmed app. All admin rules and functions go through `is_admin()`, so none can be skipped.
  An app that was never confirmed does not count, so a half-finished set-up locks nobody out.
- "Forgot password?" asks for the code before a new password can be set.
- A failed connection while checking no longer signs you out; it offers "Try again".
- Way back in without the phone: "Remove MFA factors" for the user in the Supabase dashboard.

## Own web address

- `docs/WEB_ADDRESS.md`: buying, connecting, the places to change, redirecting the old address. Buying
  and the account settings are the owner's.

## Going live, in this order

1. Run `007_reminders_two_step.sql` in Supabase. The old website keeps working with it.
2. Push the website.
3. The owner turns on two-step login in Settings.
