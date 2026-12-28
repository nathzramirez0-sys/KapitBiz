# Safer listing form, preview, and photos on the page

Asked for on 2026-12-28 ("Start the first four"), from a list of UI improvements.

## Why
Real businesses are added next. Typing must not get lost, mistakes must be easy to find, the owner should be able to
see their page before it goes live, and visitors should be able to look at photos without leaving the page.

## What
1. **Leave without saving?** Leaving the listing form, Categories or Packages with unsaved typing asks first: menu
   links, the Back link, Cancel, the browser's Back button, signing out, and Renew. Closing or reloading the tab shows
   the browser's own question.
2. **Preview.** A button in the Save bar opens the business page in a new tab, drawn from what is in the form right
   now, saved or not. It needs a name, a category and a town.
3. **Mistakes beside their fields.** Each one in red under its field, all at once; closed parts with a mistake open and
   say how many. A mistake disappears as soon as it is fixed.
4. **Photos open on the page.** Tap to enlarge; swipe, arrows or arrow keys to move; the X, Esc, the dark area or the
   phone's Back button closes it.

## Approaches
- **Preview:** (a) a new tab that gets the form's public fields from the admin through this browser's own storage;
  (b) a secret link for drafts, kept in the database; (c) a box inside the admin. Picked (a): it needs no database
  change, shows unsaved typing, and a draft never leaves the computer. (b) would let an owner open the draft on their
  own phone, but it opens a new way to read unpublished listings. (c) is not possible: the site's security rules don't
  allow its pages inside a frame, and the two stylesheets clash.
- **Unsaved typing:** (a) ask before leaving; (b) save a copy automatically. Picked (a): (b) would keep owners' private
  details in the browser.

## Not included
A link that owners can open themselves, saving automatically, and zoom buttons in the photo viewer (pinching works).

## Rules
- The preview gets public fields only: never the owner's name, contact details, notes or consent.
- No inline styles, HTML only through `mount()`, no new outside addresses.
