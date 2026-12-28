# Your own web address (for example kapitbiz.com)

Your site works fine at `https://kapitbiz.pages.dev`, for free. An own address looks more trustworthy and is easier to say to a customer. It costs money every year, so only you can do the buying. The rest takes about half an hour, plus waiting.

**Everything keeps working while you do this.** The old address stays on until you redirect it (step 6), and after that old links still arrive.

## 1. Choose and buy the address

| Address | Where | About how much a year (checked December 2026) |
|---|---|---|
| `.com` | **Cloudflare → Domain registration.** Easiest: your site is already there, so step 2 becomes one click | US$11 |
| `.ph` or `.com.ph` | A registrar that sells `.ph` | US$45 to 50, often more |

- Look at the **renewal** price, not only the first year. Some shops start cheap and then double it.
- Turn on **auto-renew**. If the address runs out, your site is gone and someone else can buy it.
- Turn on **two-factor authentication** at the shop where you buy it. Whoever controls the address controls the site.
- Use an email address you will keep: the renewal notices go there.
- Never pay for "SEO", "email" or "privacy" extras you did not ask for. Cloudflare hides your personal details for free where the ending allows it.

## 2. Connect it to the site

**Bought somewhere else than Cloudflare?** First put it under Cloudflare: Cloudflare → **Add a domain** → type it → Free plan. Cloudflare shows two *nameservers*. Fill those in at the shop where you bought the address. It can take a day before Cloudflare says **Active**. (Needed for an address without anything in front, such as `kapitbiz.com`.)

Then: Cloudflare → **Workers & Pages** → **kapitbiz** → **Custom domains** → **Set up a custom domain** → type your address → **Continue** → confirm. Do it a second time for the one with `www.` in front.

Wait until both say **Active**, then open your new address. You should see your site.

## 3. Tell the login system (do this before step 4)

Supabase → **Authentication** → **URL Configuration**:

- **Site URL:** `https://YOUR-ADDRESS`
- **Redirect URLs:** add `https://YOUR-ADDRESS/admin/`. Keep the old one for now.

Without this, "Forgot password?" sends you to the old address.

## 4. Change the address in the website

Three places. You can ask Claude: *"change the web address to YOUR-ADDRESS"*.

| File | What |
|---|---|
| `public/assets/js/config.js` | `site.url` |
| `public/index.html` | the `og:image` line near the top (the picture for shared links) |
| `docs/ADMIN_GUIDE.md` | the link in the refund message you send to customers |

`npm test` fails if the first two are not the same. The sitemap and the link previews follow the new address by themselves.

## 5. Check it

- [ ] The home page, the Directory and a business page open at the new address, with a padlock.
- [ ] Sign in at `https://YOUR-ADDRESS/admin/`. You have to sign in again: each address has its own login. Two-step login keeps working with the same app.
- [ ] Share a business link in Messenger: the card shows the picture.
- [ ] `https://YOUR-ADDRESS/sitemap.xml` shows the new address.
- [ ] The **owner consent form** names your website: change the address there too, before the next owner signs.
- [ ] Facebook page, business cards, receipts.

## 6. Send the old address to the new one

So that links you shared earlier keep working, and Google sees one site instead of two:

1. Cloudflare → **Bulk Redirects** → **Create Bulk Redirect List**.
2. Add `kapitbiz.pages.dev` → `https://YOUR-ADDRESS`, status **301**, with **Preserve query string**, **Subpath matching** and **Preserve path suffix** ticked. Leave **Include subdomains** off, so test versions of the site still open.
3. Create a **Bulk Redirect Rule** that uses the list.
4. Open `https://kapitbiz.pages.dev/directory`: it should jump to the new address.

Add one more line for `www.YOUR-ADDRESS` → `https://YOUR-ADDRESS` in the same list.

## 7. Tell Google

[Google Search Console](https://search.google.com/search-console) → add your new address → **Sitemaps** → `https://YOUR-ADDRESS/sitemap.xml`.
