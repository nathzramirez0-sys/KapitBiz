# KapitBiz admin guide

Your dashboard is at **`https://YOUR-SITE/admin/`**. Log in with the email and password from README Step 4.
It works on a phone, but adding photos and long descriptions is easier on a computer.

The menu: **Dashboard · Listings · + Add · Expiring · Payments · Locations · Categories · Packages · Settings**.

---

## The usual flow for a new customer

1. The owner messages you on Messenger, by phone or by email.
2. Agree on a package and tell them how to pay (GCash, Maya, bank transfer: whatever you put in `config.js`). **Before they pay**, tell them the refund rule:
   > You can cancel for a full refund until we publish your page. After that, payments are not refundable. Full terms: kapitbiz.pages.dev/terms
3. Collect their details. A simple message template:
   > Business name · Category · City/municipality · Address/landmark · Short description (1–2 lines) · Phone · Messenger link · Facebook page · Opening hours · Up to N photos · Your full name and contact (private, for renewals) · "I agree that KapitBiz may publish these business details."
4. **Get their consent in writing.** "Yes, I agree" in Messenger is fine. Screenshot or note it.
5. Once paid, add the listing (below). Send them the link to their page.

## Add a business

**+ Add** in the menu.

| Section | What to fill in |
|---|---|
| **Business** | Name, category, city/municipality (type a few letters and pick from the list), address, short description (shown on cards), long description, tags such as `delivery, catering, GCash` |
| **Web address** | Filled in automatically from the name, e.g. `/b/aling-nenas-carinderia-calamba`. Don't change it after you've shared the link. |
| **Contact buttons** | Phone, Messenger (username or `m.me/…` link), WhatsApp, Facebook page, website, public email. Leave blank whatever they don't have; blank buttons are hidden. |
| **Hours** | Tick open days and set times. "Copy Monday to all days" saves time. For a lunch break, add a second time range. For overnight, e.g. 6 PM–2 AM, just enter it; it works. |
| **Map** | Optional latitude/longitude. Right-click the spot in Google Maps and click the numbers to copy them. With them, the page shows a real map with a pin. Without them, it shows a simple drawing and "Map" searches the address. |
| **Package & status** | Package, **Status** (Draft / Active / Hidden), **Start date**, **Expiry date**, and Featured if the package allows it |
| **Owner (private)** | Owner's name, phone, Messenger, email, notes, **consent** tick and date. **Never shown on the website.** |

Then click **Save**. You'll stay on the edit page so you can add photos.

- **Something missing or wrong?** Nothing is saved, and each mistake is shown in red under its field. The red goes away as soon as you fix it.
- **Leaving with unsaved typing?** The admin asks first. Choose **Keep editing** to go back to the form.

**Preview** (next to Save) opens the page in a new tab, just as visitors would see it, including changes you haven't saved. It works for Drafts, so you can check a page before it goes live. Only your own browser can show it: to let the owner see it, show them your screen or send a screenshot. Don't send the link; it is empty on their phone.

**What makes a listing visible on the site?** All three must be true:
- Status is **Active**
- Start date is today or earlier (or empty)
- Expiry date is today or later (or empty = never expires)

A listing that expires simply disappears from the site the next day (Philippine time). Nothing is deleted.

You can't set a listing Active until the consent box is ticked.

## Photos

On a saved listing, scroll to **Photos** → **Add photos**.
- Pick JPG, PNG or WebP. Phone photos are fine: they're shrunk in your browser to about 1200 px and saved as WebP before upload.
- The number allowed depends on the package (no package 1, Basic 6, Featured 12; you can change these in **Packages**).
- The **first photo is the cover**. Use ↑ / ↓ to reorder.
- Fill in the photo description ("Front of the store", "Bestseller: bulalo"). It helps blind visitors and Google.
- Only upload photos the owner sent you or allowed you to use.

## Featured listings

Featured listings get a badge and show **first** in results. Pick where:

| Featured in | Shows first when someone browses or searches… |
|---|---|
| **This city/municipality** | that city only |
| **The whole province** | the province or any of its cities |
| **Nationwide** | everywhere, including the home page "Featured" section |

**Metro Manila and a few other cities have no province**, so the form only offers the city or Nationwide for them.

**The Featured package does not turn the boost on by itself.** Tick **Featured** on the listing and choose where. The listing form and the payment form remind you if it's missing.

Only packages with **Allows featured** can be featured. You can charge more for wider scopes. Note your prices in the package description.

## Record a payment or renew a listing

**Listings** → the listing's **Renew** button, or **Expiring** → **Renew**.
- **First payment:** the expiry date is counted from **today** (or from the start date, if that's later).
- **Renewal:** it's counted from the **later** of today or the current expiry, so early renewals don't lose days.
- You can change the date.
- Enter the amount, method, date paid and reference number (e.g. the GCash ref).
- **Save**: the expiry is extended and the payment is recorded in one step.
- Renewing a **Draft** also makes it Active. If the owner's consent isn't ticked and saved yet, Renew stops and asks you to do that first.
- "Keep current expiry (payment only)" records a payment without changing dates, e.g. for an upgrade.

## Every week: check Expiring

**Expiring** lists listings that expire within 30 days, and those that expired in the last 60 days, with the owner's contact details.
- **Copy reminder** copies a ready message you can paste into Messenger.
- Sort the **Listings** page by expiry for the full picture.

## Hide vs delete

- **Hide** (set Status to *Hidden*) removes it from the site but keeps everything. Use this for unpaid, paused or disputed listings. **Prefer this.**
- **Delete** (bottom of the edit page → **Delete this listing…**) asks you to type `DELETE` and removes the listing, its photos and private details forever. Payment records stay in the Payments log. Use it when an owner withdraws permission or asks for their data to be erased, and for any listing that expired more than 12 months ago (sort **Listings** by expiry to find them).

## Payments

**Payments** shows payments by month with a total. **Download CSV** opens in Excel or Google Sheets for your records and taxes. The Dashboard shows this month's income.

## Categories and packages

- **Categories:** rename, change the emoji icon, reorder, add new ones, or switch one off. Switching one off hides it from menus; listings in it stay. The database refuses to delete a category that still has listings; move them to another category first, or just switch it off.
- **Packages:** change prices, length in months, photo limit, whether it allows featuring, and the description shown on the Packages page. Prices on the website update immediately. Changing a price doesn't change past payments.

## Locations

All 1,642 cities and municipalities are already loaded. **Locations** lets you:
- **Search** any place.
- **Switch a place off** if it should never appear in search (rarely needed).
- **Re-import from CSV** when the PSGC changes, e.g. a new city or a renamed municipality. See [LOCATIONS.md](LOCATIONS.md). Re-importing updates names and adds new places. It never deletes a place or touches listings.

The public "Browse" menus only show places that have at least one live listing, so they fill up as you add businesses.

## Settings

- **Change password.**
- **Delete sample data.** Removes the 20 "(Sample)" businesses, their photos and sample payments. Do this before launch. Your real listings are not touched.

## If something goes wrong

| Problem | Try |
|---|---|
| "You're signed in but not an admin" | Your user isn't in `public.admins`. Re-run the insert in README Step 4. |
| Forgot password | "Forgot password?" on the login page. The email link only works if your site address is in Supabase → Authentication → URL Configuration. |
| Site shows "Couldn't load" | Free Supabase projects pause when unused. Supabase dashboard → your project → **Restore**. See [SUPABASE_FREE_PLAN.md](SUPABASE_FREE_PLAN.md). |
| A listing doesn't appear | Check Status = Active, start date ≤ today, expiry ≥ today. |
| Photo upload fails | Check the package's photo limit; the file must be an image; try a smaller photo. |
| Changes don't show | Refresh the page. Facebook caches link previews; use the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) → "Scrape again". |
