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
   > Business name · Category · City/municipality · Address/landmark · Short description (1–2 lines) · Phone · Messenger link · Facebook page · Opening hours · Price list (optional) · Up to N photos · Your full name and contact (private, for renewals) · "I agree that KapitBiz may publish these business details."
4. **Get their consent in writing.** "Yes, I agree" in Messenger is fine. Screenshot or note it.
5. Once paid, add the listing (below). Send them the link to their page, and offer to print their **QR poster**.

## Add a business

**+ Add** in the menu.

| Section | What to fill in |
|---|---|
| **Business** | Name, category, city/municipality (type a few letters and pick from the list), address, short description (shown on cards), long description, tags such as `delivery, catering, GCash` |
| **Web address** | Filled in automatically from the name, e.g. `/b/aling-nenas-carinderia-calamba`. Don't change it after you've shared the link or printed the QR poster. |
| **Contact buttons** | Phone, Messenger (username or `m.me/…` link), WhatsApp, Facebook page, website, public email. Leave blank whatever they don't have; blank buttons are hidden. |
| **Hours** | Tick open days and set times. "Copy Monday to all days" saves time. For a lunch break, add a second time range. For overnight, e.g. 6 PM–2 AM, just enter it; it works. |
| **Map location** | **Pick on the map**: it opens near the town. Move and zoom the map, then tap the right spot. You can still paste the two numbers from Google Maps. With a map location, the page shows a real map with a pin, and the listing can be found with **Near me** and on the map in the Directory. |
| **Prices and notice** | Optional. **Price list:** what they sell and the price, one per row (up to 60); drag the dots to change the order, or **Paste a whole list** to fill it from a message (then press **Add these lines** and check them). A plain number gets the ₱ sign; "from ₱500" and "ask" work too. **Notice:** a short message at the top of their page, such as "Closed on January 1". Give it a last day and it disappears by itself. |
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

**Still missing** at the top of the form shows what the listing still needs: photos, opening hours, a map location, a short description or a way to contact them. Press one to go there. **Listings → Incomplete** shows every listing with something missing, and the Dashboard shows how many there are.

## QR poster

On a live listing, press **QR poster**. It opens a page to print (A4) with the name of the business and a QR code: customers point their phone at it and the page of the business opens. Choose English or Filipino, then **Print or save as PDF**. **QR code as picture** gives only the code, for a menu or a flyer.

The code holds the web address of the listing, so don't change that address after printing. When the listing expires, the code leads to "Business not found" until it is renewed.

## Views and taps

The listing form has a part **Views and taps**: how many times the page was opened and how many times each button (Call, Messenger, Map…) was tapped in the last 30 days, with a bar for each day. **Copy for the owner** copies it as a short message. **Copy reminder** in Expiring adds it too: it is the best reason to renew.

- It counts from the day this feature went live. There are no numbers from before.
- Someone who opens the page twice in the same tab counts once. Robots don't count, and neither do you in the browser where you are signed in to the admin.
- It is an honest estimate, not an exact number: a visitor can come back tomorrow or use another phone.

## Photos

On a saved listing, scroll to **Photos** → **Add photos**.
- Pick JPG, PNG or WebP. Phone photos are fine: they're shrunk in your browser to about 1200 px and saved as WebP before upload.
- The number allowed depends on the package (no package 1, Basic 6, Featured 12; you can change these in **Packages**).
- **Crop or rotate:** press it under a photo, drag the frame, or turn the photo, then save. **Card shape** is how the photo looks in the lists. Until you close or reload the admin, you can open it again and press **Whole photo** to undo a crop.
- The **first photo is the cover**. Press **Make cover** on another photo to put it first.
- **Change the order:** drag a photo by the dots under it (with the mouse or your finger), or use ↑ / ↓. It saves by itself.
- Fill in the photo description ("Front of the store", "Bestseller: bulalo"). It helps blind visitors and Google.
- Only upload photos the owner sent you or allowed you to use.

## Copy a listing (a second branch, or a similar business)

Open the listing → at the bottom, **Copy this listing**. You get a new form, already filled in.
- **Copied:** name, category, descriptions, tags, contact buttons, opening hours, price list, package and the owner's contact details.
- **Not copied:** the town, address and map location, photos, notice, dates, Featured, your notes, payments and the **owner's consent**. Ask for consent again: the owner agreed to publish the first page, not this one.
- Nothing is saved until you press **Create listing**. The new one is a Draft, and the original does not change.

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
- **Copy reminder** copies a ready message you can paste into Messenger, and notes **Reminded today** on the listing. **Email** does the same.
- Called or texted them instead? Press **Mark as reminded**. Pressed it by mistake? **Remove note**.
- Later it says how long ago that was, also on the Dashboard. After a renewal the note disappears by itself. Visitors never see it.
- Sort the **Listings** page by expiry for the full picture.

## Hide vs delete

- **Hide** (set Status to *Hidden*) removes it from the site but keeps everything. Use this for unpaid, paused or disputed listings. **Prefer this.**
- **Delete** (bottom of the edit page → **Delete this listing…**) asks you to type `DELETE` and removes the listing, its photos and private details forever. Payment records stay in the Payments log. Use it when an owner withdraws permission or asks for their data to be erased, and for any listing that expired more than 12 months ago (sort **Listings** by expiry to find them).

## Payments

**Payments** shows the whole year as a chart, with the total of the year and of one month. Press a bar to see the payments of that month; the arrows go to another year. Payments of sample listings count too, until you delete the sample data. **Download CSV** opens in Excel or Google Sheets for your records and taxes. The Dashboard shows this month's income.

## Categories and packages

- **Categories:** rename, change the emoji icon, reorder, add new ones, or switch one off. Switching one off hides it from menus; listings in it stay. The database refuses to delete a category that still has listings; move them to another category first, or just switch it off.
- **Packages:** change prices, length in months, photo limit, whether it allows featuring, and the description shown on the Packages page. Prices on the website update immediately. Changing a price doesn't change past payments.

## Locations

All 1,642 cities and municipalities are already loaded. **Locations** lets you:
- **Search** any place.
- **Switch a place off** if it should never appear in search (rarely needed).
- **Re-import from CSV** when the PSGC changes, e.g. a new city or a renamed municipality. See [LOCATIONS.md](LOCATIONS.md). Re-importing updates names and adds new places. It never deletes a place or touches listings.

The public "Browse" menus only show places that have at least one live listing, so they fill up as you add businesses.

## Light or dark

**Auto · Light · Dark** is at the bottom of the menu (on a phone: **More**). Auto follows your phone or computer. It is only for the device you are on. Visitors have the same choice at the bottom of the website.

## Settings

- **Change password.**
- **Two-step login.** A second lock: after your password you also type a 6-digit code from an app on your phone. See below.
- **Delete sample data.** Removes the 20 "(Sample)" businesses, their photos and sample payments. Do this before launch. Your real listings are not touched.

## Two-step login

Someone who finds out your password still can't get in, and can't reach the database around the website either.

**Turn it on:** Settings → **Turn on two-step login** → scan the picture with an authenticator app (Google Authenticator or Microsoft Authenticator, both free) → type the code it shows. Then reload the admin on every other device where it is open: it asks for the code there too.

**Signing in:** email and password, then the code. It changes every 30 seconds. You stay signed in on that device, as before.

**Lost your phone, or got a new one?** You can't lock yourself out for good, because you own the Supabase project:
1. Sign in at supabase.com and open the project.
2. **Authentication → Users** → click your email → **Remove MFA factors**.
3. Go back to the admin, sign in with only your password, and turn two-step login on again with the new phone.

That makes your **Supabase account** the spare key, so make sure you can open it without your phone. Do this *before* you turn on two-step login here:
- **You sign in to Supabase with GitHub:** GitHub → Settings → **Password and authentication** → turn on two-factor authentication, and write down the **recovery codes** it gives you.
- **You sign in to Supabase with an email and password:** supabase.com → your account → **Security** → turn on multi-factor authentication, and write down the 10 **recovery codes**. It shows them only once.

Keep those codes on paper, not only on your phone.

Never share the picture, the key under it, or a code. KapitBiz, Supabase and Claude never need them.

## If something goes wrong

| Problem | Try |
|---|---|
| "You're signed in but not an admin" | Your user isn't in `public.admins`. Re-run the insert in README Step 4. |
| "That code is not right" | Type the newest code. If it keeps happening, set the clock of your phone to automatic: the codes depend on the time. |
| Forgot password | "Forgot password?" on the login page. With two-step login on, it asks for the code first. The email link only works if your site address is in Supabase → Authentication → URL Configuration. |
| Site shows "Couldn't load" | Free Supabase projects pause when unused. Supabase dashboard → your project → **Restore**. See [SUPABASE_FREE_PLAN.md](SUPABASE_FREE_PLAN.md). |
| A listing doesn't appear | Check Status = Active, start date ≤ today, expiry ≥ today. |
| Photo upload fails | Check the package's photo limit; the file must be an image; try a smaller photo. |
| Changes don't show | Refresh the page. Facebook caches link previews; use the [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) → "Scrape again". |
