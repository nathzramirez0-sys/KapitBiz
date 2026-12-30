# Security checklist

Assume the GitHub repository is **public**: anyone can read the code, including `config.js`. That's fine as long as these hold.

## What's protected, and how

| Rule | Where it's enforced |
|---|---|
| Visitors see only listings that are **Active**, have started, and **haven't expired** | RLS policy "public reads live businesses" + `is_live()` in `001_schema.sql` |
| Visitors never see status, start/expiry dates or package of any listing | Column-level `grant select (...)` on `businesses` |
| Owner names, phones, notes and consent are never public | Separate table `business_private`: no public access at all |
| Payments are never public | Table `payments`: admins only |
| How often a page was opened or a button tapped is never public | Table `listing_stats`: admins only. Visitors can only add 1 through `count_visit()`, for a live listing and a known button; it stores a total per day, nothing about the visitor |
| The position of a visitor who taps **Near me** is not kept | `lib/near.js` rounds it to about 1 km before it is sent, and nothing in the database stores it. The browser asks the visitor first (`Permissions-Policy: geolocation=(self)`) |
| Only admins can change anything | Every table: "admins manage …" policy using `is_admin()`, which checks `public.admins` |
| A logged-in user can't make themselves an admin | Insert/update/delete on `admins` revoked from all API users |
| With two-step login on, a stolen password alone opens nothing | `is_admin()` also wants the 6-digit code (`aal2`) once the account has a confirmed authenticator app, so the website can't be skipped |
| Nobody can sign up | Supabase setting (README Step 3), checked by `npm run test:live` |
| Photos: public read, admin-only upload/delete, 2 MB, images only | Storage bucket `business-photos` + storage policies |
| No `<script>` injection through listing text | Everything is escaped in `public/assets/js/lib/html.js`; links allow only `http(s)` |
| Browser can't load scripts, styles or fonts from other sites | Content-Security-Policy in `public/_headers` (and `functions/_lib/shared.js`). Pictures may also come from Supabase (photos) and `tile.openstreetmap.org` (the maps) |
| No inline styles (no `style="..."`, no `<style>`) | CSP `style-src 'self'` without `'unsafe-inline'`. Style with classes in the CSS files; JavaScript may still set `el.style...` |
| A forgotten escape can't put HTML into the page | CSP Trusted Types (`require-trusted-types-for 'script'; trusted-types kapitbiz`). Chrome and Edge refuse plain strings in `innerHTML` and similar; the one allowed policy, in `public/assets/js/lib/trusted.js`, is used only by `mount()` / `append()` in `html.js` and for the JSON-LD in `seo.js`. Safari and Firefox rely on the escaping alone |
| Other sites can't keep a handle on the site's window or load its files into their pages | `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin`; only `/assets/img/*`, the favicons, `/apple-touch-icon.png` and `/manifest.webmanifest` are `cross-origin`, so link previews and home-screen icons still work |
| Secret keys never in the repo | Only the public anon/publishable key is used anywhere; `.gitignore` covers `.env*`, `*.local`, `config.local.js`, `.dev.vars` |

## Run these checks

**1. In Supabase (after setup, and after any database change).**
SQL Editor → paste `supabase/tests/rls_checks.sql` → Run. Every row must say **`passed: true`**. It acts as:
- an **anonymous visitor**: can't read private tables, hidden columns, or expired/hidden listings, and can't insert/update/delete or call admin functions;
- a **logged-in non-admin**: can't write, can't make themselves admin, and can't call admin functions;
- **you**, the admin: can read and write everything. This part needs your row in `admins`.

It creates its own test rows and removes them afterwards.

**2. Against the live API, from your computer** (README Step 6):

```powershell
npm run test:live
```

It reads your URL and key from `config.js` and checks, over the internet:
- visitors can search
- they can't read private tables or hidden columns
- expired and hidden samples are invisible
- they can't add, edit or delete anything
- they can't call admin functions or import locations
- they can't upload or list photo files
- sign-ups are disabled

It doesn't create any users or data.

**3. Offline tests** (no Supabase needed): `npm test` runs the same database rules in a local copy of Postgres, plus checks for escaping, links, opening hours, SEO and the security headers (it reads `public/_headers` the way Cloudflare does, and fails if an inline style or a direct `innerHTML` creeps into the code).

## Manual checks after launch

- [ ] Open `https://YOUR-SITE/admin/` in a private/incognito window. You should see **only the sign-in form**.
- [ ] Check the headers once the site is live: `curl -sI https://YOUR-SITE/` should show the Content-Security-Policy (ending in `trusted-types kapitbiz`), `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin`; `curl -sI https://YOUR-SITE/assets/img/og-default.png` should show `Cross-Origin-Resource-Policy: cross-origin` (one value, not two). Then open the site and the admin in Chrome with DevTools → Console: there should be no "Content Security Policy" or "TrustedHTML" errors.
- [ ] Sign in with a wrong password → "Wrong email or password."
- [ ] Set a test listing's expiry to yesterday → it disappears from search, from its town's page and from `sitemap.xml`, and its link shows "Business not found".
- [ ] Set a listing to Hidden → same.
- [ ] Search the repository on GitHub for `service_role`, `secret` and `sb_secret_`. Only comments/docs should match. If a real secret was ever pushed, **rotate it** in Supabase → Project Settings → API Keys; deleting the file is not enough.
- [ ] Turn on **two-step login** for the admin: Admin → Settings. Then sign out and in once, to see that it asks for the code.
- [ ] Turn on **two-factor authentication** for Supabase, GitHub, Cloudflare and your domain registrar.

## If something leaks

- **Secret / service_role key pushed to GitHub:** Supabase → Project Settings → API Keys → roll (regenerate) it immediately. Then remove it from the repo.
- **Admin password leaked:** change it in Admin → Settings, or Supabase → Authentication → Users. Check Admin → Listings for changes you didn't make.
- **Owner data exposed:** under the Data Privacy Act you may need to notify the **National Privacy Commission** and the affected people within a short deadline (72 hours at the time of writing). Check privacy.gov.ph for the current rules.

## For developers changing the schema

- New table? `enable row level security` and add explicit policies. Anything not granted is denied.
- Need a public column on `businesses`? Add it to the column `grant select (...)` list. Never `grant select on businesses` as a whole.
- Public functions stay `security invoker`, so RLS still applies. Only `is_admin()` and `count_visit()` are `security definer`.
- Render user text only through the `html` template or `esc()`, and put HTML into the page only with ``mount(el, html`...`)`` or ``append(el, html`...`)``. Don't assign `innerHTML`, call `insertAdjacentHTML` or create another Trusted Types policy: in Chrome and Edge the CSP blocks them, and `npm test` fails. To empty an element use `el.replaceChildren()`.
- Don't add `style="..."` or `<style>` (the CSP blocks them). Use a class, or set `el.style` from JavaScript.
- Changing a header? Edit `public/_headers` and `SECURITY_HEADERS` in `functions/_lib/shared.js` together (`npm test` checks that they match). Cloudflare joins a header set by two matching rules with a comma; to replace one for a path, first remove it with `! Header-Name` (see the font and image rules).
- Re-run `npm test` and `rls_checks.sql`.
