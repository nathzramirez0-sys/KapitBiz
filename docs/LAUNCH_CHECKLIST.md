# Launch checklist: what you still need to fill in

Tick these off before you tell people about the site. Search the project for `PLACEHOLDER` to find most of them.

## 1. Your details: `public/assets/js/config.js`

- [ ] `contact.ownerName`: your name or business name
- [ ] `contact.messengerUsername`: from `facebook.com/<username>` (the Contact page builds `m.me/<username>`)
- [ ] `contact.phone`: your mobile number
- [ ] `contact.whatsapp`: optional
- [ ] `contact.email`
- [ ] `contact.responseHours`
- [ ] `contact.facebookPageUrl`: optional
- [ ] `contact.paymentMethods`: e.g. "GCash, Maya or BDO transfer"
- [ ] `site.url`: your real address, e.g. `https://kapitbiz.ph` (no slash at the end)
- [ ] `supabase.url` and `supabase.anonKey`: README Step 5

## 2. Look and brand

- [ ] **Logo:** the header and footer show the KapitBiz mark (two linked rings on a teal tile) next to the text wordmark "Kapit" + "Biz". The mark's master file is `public/assets/img/logo-mark.svg`; the site draws the same shapes inline (`brand()` in `public/assets/js/components/layout.js`). For your Facebook page, flyers and print use `public/assets/img/logo-on-light.png` (for white backgrounds) or `logo-on-dark.png` (for dark backgrounds): 1200 px wide, transparent background. To show your own logo image in the header instead, put a small SVG or PNG in `public/assets/img/` and set `brand.logoUrl: '/assets/img/logo.svg'`.
- [ ] **Icons:** browser tab `public/favicon.svg` (a copy of `logo-mark.svg`) plus `public/favicon.ico` for older browsers; iPhone home screen `public/apple-touch-icon.png` (180 × 180); Android and installed-app icons `public/assets/img/icon-192.png`, `icon-512.png` and `icon-maskable-512.png`, listed in `public/manifest.webmanifest`. If you ever change the logo, replace all of them with the same names and sizes.
- [ ] **Share image:** `public/assets/img/og-default.png` (1200 × 630 px) is the picture Facebook, Messenger and Viber show when someone shares the home page or any page without a photo of its own, including business pages that have no photos yet. Business pages with photos use their first photo. Its address in `public/index.html` (`og:image`, inside the `seo:start` block) must match `site.url`: when you move to your own domain, change it there too (`npm test` reminds you). After launch, paste your address into Facebook's Sharing Debugger (developers.facebook.com/tools/debug) and press **Scrape Again** whenever the picture changes.
- [ ] **Colors** (optional): `config.js` → `colors`. Keep text dark on light backgrounds for readability.

## 3. Prices and packages

- [x] Admin → **Packages**: prices decided on 22 December 2026: Basic ₱499 and Featured ₱1,499 per year. Change them there any time; it does not affect what customers already paid.
- [x] Featured costs the same for every scope (city / province / nationwide): decided on 22 December 2026.

## 4. Text and legal pages: `public/assets/js/i18n/en.js`

- [x] **About:** your story, why you started it. (Add your name or town later if you like.)
- [x] **FAQ:** checked against how the site works on 22 December 2026.
- [ ] **Terms of Use:** have the draft reviewed by a lawyer. Refund rule decided on 22 December 2026: full refund before publishing, none after. If you change it, change the FAQ, the Packages note, the consent form and the message in `docs/ADMIN_GUIDE.md` too.
- [ ] **Privacy Policy:** have the draft reviewed by a lawyer (Data Privacy Act of 2012, RA 10173). Your name and contact, as the person in charge of personal data, come from `config.js`.
- [ ] Read the Terms and Privacy drafts, have a lawyer check them, and change the "Last updated" date in `public/assets/js/i18n/en.js` when you change the text. The "Draft" note at the top disappears once your real contact details, including `address`, are in `config.js`.

## 5. Privacy and consent (Philippine Data Privacy Act)

- [ ] For **every** listing, get the owner's agreement to publish, in writing (Messenger is fine), and tick the consent box with the date.
- [ ] Keep owner details only as long as you need them. Delete them when someone stops being a customer and asks.
- [ ] Check whether you need to **register with the National Privacy Commission** (privacy.gov.ph). Rules depend on your size and what data you process. If unsure, ask the NPC or a lawyer.
- [ ] Only use photos the owner gave you or allowed you to use.

## 6. Business registration and payments

Not code, but worth doing early:

- [ ] Register the business name with **DTI**, and with your **BIR** RDO for receipts and taxes, plus the barangay or Mayor's permit as needed.
- [ ] Issue receipts for payments. The **Payments → Download CSV** export helps with records.

## 7. Clean-up before launch

- [ ] Admin → **Settings** → **Delete sample data**. This removes the 20 "(Sample)" businesses.
- [ ] Add at least a few real listings so the site doesn't look empty.
- [ ] Run the security checks again on the live project: README Step 6.
- [ ] Open the live site on your phone: search, open a business, tap Call / Messenger / Map.
- [ ] Share a business link in Messenger to see the preview card.
- [ ] Submit `https://YOUR-DOMAIN/sitemap.xml` in Google Search Console.

## 8. Accounts and safety

- [ ] Your Supabase, Cloudflare, GitHub and domain registrar accounts use **strong, different passwords** and **two-factor authentication**.
- [ ] **Two-step login** is on in Admin → Settings, and the recovery codes of the account that opens Supabase (GitHub, or Supabase itself) are on paper. See "Two-step login" in the [admin guide](ADMIN_GUIDE.md).
- [ ] You know where your Supabase **database password** is saved (README Step 1).
- [ ] GitHub → **Actions** → "Keep Supabase awake" shows a green check for its last run (README Step 10).
- [ ] Re-read the current terms of Cloudflare Pages (or Netlify) and Supabase for commercial use.
