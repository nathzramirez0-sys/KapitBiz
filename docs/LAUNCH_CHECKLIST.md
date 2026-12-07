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

- [ ] **Logo:** the header shows a text wordmark ("Kapit" + "Biz"). To use an image, put a small SVG or PNG in `public/assets/img/` and set `brand.logoUrl: '/assets/img/logo.svg'`.
- [ ] **Favicon:** replace `public/favicon.svg` with your icon.
- [ ] **Share image:** add `public/assets/img/og-default.png` (1200 × 630 px). This is what Facebook shows when someone shares your home page. Then add `<meta property="og:image" content="https://YOUR-DOMAIN/assets/img/og-default.png">` inside the `seo:start` block of `public/index.html`. Business pages use their own cover photo automatically.
- [ ] **Colors** (optional): `config.js` → `colors`. Keep text dark on light backgrounds for readability.

## 3. Prices and packages

- [ ] Admin → **Packages**: set your real prices, length, photo limits and descriptions. The ₱499 / ₱1,499 prices are only examples.
- [ ] Decide whether featuring costs extra per scope (city / province / nationwide) and say so in the package description.

## 4. Text and legal pages: `public/assets/js/i18n/en.js`

- [ ] **About:** your story, why you started it.
- [ ] **FAQ:** check the answers match how you actually work (refunds, how long until a listing is live, …).
- [ ] **Terms of Use:** the current text is a **placeholder**. Have it reviewed, ideally by a lawyer. Cover refunds, what listings you may refuse or remove, and that you don't guarantee businesses.
- [ ] **Privacy Policy:** the current text is a **placeholder** written with the **Data Privacy Act of 2012 (RA 10173)** in mind. Fill in your name and contact as the person in charge of personal data, how long you keep owner details, and how people can ask for deletion.
- [ ] Remove the "PLACEHOLDER — not legal advice" notice at the top of the Terms and Privacy text once they're final, and replace "Last updated: [DATE]".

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
- [ ] You know where your Supabase **database password** is saved (README Step 1).
- [ ] Optional: set up the keep-awake GitHub Action (README Step 10).
- [ ] Re-read the current terms of Cloudflare Pages (or Netlify) and Supabase for commercial use.
