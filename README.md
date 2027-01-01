# KapitBiz

**Local businesses, linked together.** A paid business directory for the whole Philippines.

- **Public site:** customers search businesses by region, province, city/municipality and category.
- **Admin dashboard (`/admin`)**, for you only: add, edit, renew and hide listings, upload photos, track payments and expiry dates.
- Business owners **don't sign up**. They message you, pay, and you add their listing.

It's a plain HTML/CSS/JavaScript site (no framework, no build step) with **Supabase** as the database, hosted on **Cloudflare Pages**.

> New to this? Follow the steps below in order. Each one says where to click and what to paste.
> Allow about 1–2 hours for the first setup.

---

## Contents

1. [What's in this folder](#whats-in-this-folder)
2. [Optional: preview it on your computer first](#optional-preview-it-on-your-computer-first)
3. [Step 1: Create the Supabase project](#step-1-create-the-supabase-project)
4. [Step 2: Create the database (run the SQL)](#step-2-create-the-database-run-the-sql)
5. [Step 3: Turn off public sign-ups](#step-3-turn-off-public-sign-ups)
6. [Step 4: Create your admin account](#step-4-create-your-admin-account)
7. [Step 5: Put your keys in the config file](#step-5-put-your-keys-in-the-config-file)
8. [Step 6: Run the security checks](#step-6-run-the-security-checks)
9. [Step 7: Push to your GitHub repository](#step-7-push-to-your-github-repository)
10. [Step 8: Deploy to Cloudflare Pages](#step-8-deploy-to-cloudflare-pages)
11. [Step 9: Connect your own domain](#step-9-connect-your-own-domain)
12. [Step 10 (optional): Stop the free database from pausing](#step-10-optional-stop-the-free-database-from-pausing)
13. [Before you launch](#before-you-launch)
14. [Everyday use, tests, and further docs](#everyday-use-tests-and-further-docs)
15. [How the security works](#how-the-security-works)
16. [Growing into the KapitBiz Suite](#growing-into-the-kapitbiz-suite)

---

## What's in this folder

```
KapitBiz/
├── public/                      ← the website (this folder is what gets published)
│   ├── index.html               ← public site (all pages are drawn by JavaScript)
│   ├── admin/index.html         ← admin dashboard
│   ├── _headers                 ← security headers for the host
│   ├── favicon.svg, favicon.ico, apple-touch-icon.png, manifest.webmanifest ← tab and home-screen icons
│   └── assets/
│       ├── js/config.js         ← ★ YOUR SETTINGS: brand, colors, contact details, Supabase keys
│       ├── js/i18n/en.js        ← ★ ALL WEBSITE TEXT (About, FAQ, Terms, Privacy too)
│       ├── js/i18n/fil.js       ← ★ the same text in Filipino
│       ├── js/pages/…           ← public pages (home, directory, business, …)
│       ├── js/admin/…           ← admin dashboard code
│       ├── css/…                ← styles
│       ├── img/…                ← logo mark, logo images, app icons, link-preview share image
│       └── vendor/supabase.js   ← Supabase library (copied from npm, not a CDN)
├── functions/                   ← small server code on Cloudflare: sitemap.xml, robots.txt,
│                                  link previews for business pages on Facebook/Messenger
├── supabase/
│   ├── migrations/001_schema.sql   ← ★ the database: tables, security rules, search
│   ├── migrations/005_remove_free_package.sql ← update for databases set up before it (see Step 2)
│   ├── migrations/006_open_now_filter.sql ← update for databases set up before it (see Step 2)
│   ├── migrations/007_reminders_two_step.sql ← update for databases set up before it (see Step 2)
│   ├── migrations/008_sell_and_find.sql ← update for databases set up before it (see Step 2)
│   ├── migrations/009_keep_services_order.sql ← update for databases set up before it (see Step 2)
│   ├── seed/002_locations.sql      ← all 1,642 cities/municipalities (PSGC)
│   ├── seed/003_sample_data.sql    ← 20 SAMPLE businesses (delete before launch)
│   ├── seed/delete_sample_data.sql
│   └── tests/rls_checks.sql        ← security checks you run in Supabase
├── scripts/
│   ├── psgc/import-psgc.mjs     ← rebuilds the location data from the PSGC
│   ├── dev-server.mjs           ← preview server for your computer
│   ├── keep-awake.mjs           ← the daily "keep Supabase awake" read
│   └── vendor.mjs               ← updates public/assets/vendor/supabase.js
├── data/psgc/locations.csv      ← cleaned location list (also importable from the admin)
├── tests/                       ← automated tests
├── docs/                        ← admin guide, launch checklist, free-plan notes, …
└── .github/workflows/           ← runs "keep Supabase awake" every day
```

---

## Optional: preview it on your computer first

You can look around the public site with the sample data before creating any accounts.

1. Install **Node.js LTS** from <https://nodejs.org> (click the big LTS button, then Next, Next, Finish).
2. Open the project folder in a terminal. In VS Code: *Terminal → New Terminal*.
3. Run these two commands. The first downloads the test tools, once; the second starts the preview.

```powershell
npm install
```

```powershell
npm run demo
```

4. Open <http://localhost:8788> in your browser. Press `Ctrl + C` in the terminal to stop it.

The demo runs a small copy of the real database inside Node on your computer. The admin dashboard needs a real Supabase project (Step 1 onwards).

---

## Step 1: Create the Supabase project

1. Go to <https://supabase.com> and sign up (GitHub login is easiest).
2. Click **New project**.
   - **Name:** `kapitbiz`
   - **Database password:** click *Generate a password* and **save it in a password manager**. You'll rarely need it, but you can't see it again.
   - **Region:** pick **Southeast Asia (Singapore)**, the closest to the Philippines.
   - **Plan:** Free is fine to start (see [docs/SUPABASE_FREE_PLAN.md](docs/SUPABASE_FREE_PLAN.md)).
3. Wait 1–2 minutes until the project is ready.

## Step 2: Create the database (run the SQL)

You'll paste three files into the Supabase **SQL Editor**, one at a time, **in this order**.

For each file:

1. In Supabase, click **SQL Editor** (left menu) → **New query**.
2. On your computer, open the file in VS Code or Notepad, select all (`Ctrl + A`), copy (`Ctrl + C`).
3. Paste into Supabase and click **Run** (or `Ctrl + Enter`).
4. Wait for "Success". A table of results is fine.

| Order | File | What it does |
|---|---|---|
| 1 | `supabase/migrations/001_schema.sql` | Tables, security rules, search, photo storage, categories, packages |
| 2 | `supabase/seed/002_locations.sql` | All regions, provinces and cities/municipalities (about 550 KB; it takes a few seconds) |
| 3 | `supabase/seed/003_sample_data.sql` | 20 SAMPLE businesses so the site doesn't look empty while you test. Should end by showing `20`. |

> **Set up your database before `005_remove_free_package.sql` existed?** Run it once the same way. It removes the Free package. New installs don't need it.
>
> **Set up your database before `006_open_now_filter.sql` existed?** Run it once the same way. It powers the **Open now** button in the Directory (and the "Open now" / "Closed now" labels on listing cards). New installs don't need it: file 1 already includes it.
>
> **Set up your database before `007_reminders_two_step.sql` existed?** Run it once the same way, before the website version that needs it goes live. It adds the "Reminded on" note for expiring listings, and makes the database ask for the code of two-step login. New installs don't need it.
>
> **Set up your database before `008_sell_and_find.sql` existed?** Run it once the same way, before the website version that needs it goes live. It adds the price list, the notice, the counts of views and taps, **Near me**, the map in the Directory and the saved list. It ends with a small table: every value should be `true`. New installs don't need it.
>
> **Set up your database before `009_keep_services_order.sql` existed?** Run it once the same way. It keeps the services of a listing in the order you typed them. New installs don't need it.

> If file 2 is too big to paste, skip it for now. After Step 5, import `data/psgc/locations.csv` in **Admin → Locations → Re-import from CSV**, then run file 3.

**Why three files instead of one?** The sample businesses need the locations to exist first, and the locations file is large, so they're kept separate.

## Step 3: Turn off public sign-ups

Only you should be able to log in.

1. Supabase → **Authentication** → **Sign In / Providers** (on older screens: *Providers* and *Settings*).
2. Turn **off** "Allow new users to sign up". Save.
3. Leave the **Email** provider enabled (you log in with email and password).

Supabase sometimes renames menu items. If you can't find it, search their docs for "disable signups".

## Step 4: Create your admin account

1. Supabase → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter **your email** and a **strong password** (12+ characters, saved in a password manager). Tick **Auto Confirm User**. Click **Create user**.
3. Go to **SQL Editor** → **New query**, paste this, **replace the email with yours**, and click Run:

```sql
insert into public.admins (user_id, email)
select id, email from auth.users where email = 'you@example.com';
```

It should say `1 row` inserted. If it says `0`, the email doesn't exactly match the user you created.

> Logging in isn't enough by itself to change anything. The database only accepts changes from accounts listed in `public.admins`.

## Step 5: Put your keys in the config file

1. Supabase → **Project Settings** (gear icon) → **API Keys** (on some screens, **Data API** / **API**).
2. Copy:
   - the **Project URL**, like `https://abcdefgh.supabase.co`
   - the **publishable** key (`sb_publishable_…`) **or** the legacy **anon public** key (`eyJ…`). Either works.
3. Open `public/assets/js/config.js` and replace the two placeholders:

```js
supabase: {
  url: 'https://abcdefgh.supabase.co',
  anonKey: 'sb_publishable_xxxxxxxxxxxxxxxx',
  ...
```

4. While you're in that file, also replace the **contact details** (they're marked `PLACEHOLDER`).

⚠️ **Never** put the **secret** / **service_role** key in this file or anywhere in this repository. The publishable/anon key is *meant* to be public: every visitor's browser downloads it, and the security rules decide what it can do.

5. Supabase → **Authentication** → **URL Configuration**:
   - **Site URL:** your live address (for now `https://kapitbiz.pages.dev`, or whatever Cloudflare gives you in Step 8)
   - **Redirect URLs:** add `https://YOUR-DOMAIN/admin/` and `http://localhost:8788/admin/`

   This makes "Forgot password?" links come back to your admin page.

To test locally with your real project, run `npm run dev` and open <http://localhost:8788/admin/>.

## Step 6: Run the security checks

**A. In Supabase.** In the SQL Editor, paste `supabase/tests/rls_checks.sql` and Run. Every row must show `passed = true`. It pretends to be a visitor, a logged-in non-admin, and you. It creates a few test rows and deletes them again.

**B. From your computer, against the live project.** This needs Node.js; see the preview section above.

```powershell
npm run test:live
```

Every line must say `PASS`. It checks, as an anonymous visitor, that private tables, hidden or expired listings, writes, photo uploads and admin functions are all blocked, and that sign-ups are off.

**C. The automated tests**, which need no Supabase:

```powershell
npm test
```

See [docs/SECURITY_CHECKLIST.md](docs/SECURITY_CHECKLIST.md) for manual checks too.

## Step 7: Push to your GitHub repository

The code is already committed to your local copy of `nathzramirez0-sys/KapitBiz`. After you've edited `config.js`, commit and push:

```powershell
git add -A
```

```powershell
git commit -m "Add my Supabase settings and contact details"
```

```powershell
git push -u origin main
```

Before pushing, check that you didn't add a secret: `git diff --cached` should show only the URL and the **publishable/anon** key. `.gitignore` already keeps `.env` files out.

## Step 8: Deploy to Cloudflare Pages

> **Why not GitHub Pages?** GitHub Pages' terms don't allow sites run mainly for commercial transactions, and a paid directory is one. Cloudflare Pages (or Netlify) is fine for this, but **read the current terms of whichever host you choose**. They change.

1. Sign up at <https://dash.cloudflare.com> (free).
2. Go to **Workers & Pages** → **Create** → **Pages** tab → **Connect to Git**.
   (Cloudflare also promotes "Workers" for new sites. **A Worker works too:** import the KapitBiz repo as a Worker named `kapitbiz` and keep the default deploy command (`npx wrangler deploy`). It reads `wrangler.jsonc`, which serves `public/` and runs the sitemap, robots.txt and link-preview code from `worker/index.js`. Your address then ends in `.workers.dev`.)
3. Connect GitHub and choose the **KapitBiz** repository.
4. Settings:
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** *(leave empty)*
   - **Build output directory:** `public`
   - **Root directory:** *(leave empty)*
5. Click **Save and Deploy**. After about a minute you get a link like `https://kapitbiz.pages.dev`.
6. The `functions/` folder is picked up automatically (sitemap, robots.txt, business link previews).

From now on, **every `git push` to `main` updates the live site automatically.**

**Netlify instead?** New site → Import from GitHub → publish directory `public`, no build command. `netlify.toml` is already set up. On Netlify the sitemap and link-preview functions don't run; everything else works.

## Step 9: Connect your own domain

Follow [docs/WEB_ADDRESS.md](docs/WEB_ADDRESS.md): buying it, connecting it in Cloudflare, the places where the address is written, and sending the old address to the new one.

## Step 10 (optional): Stop the free database from pausing

Free Supabase projects pause after about a week with too little activity. The included GitHub Action reads one row every day. There is nothing to set up: it uses the address and the public key in `public/assets/js/config.js`.

To test it: GitHub → **Actions** tab → "Keep Supabase awake" → **Run workflow**. It should finish with a green check. On your own computer: `node scripts/keep-awake.mjs`.

GitHub turns scheduled jobs off in public repos with no activity for 60 days. Re-enable it from the Actions tab.

---

## Before you launch

Go through **[docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md)**: contact details, logo, prices, legal pages, deleting the sample data, and the privacy and consent steps.

## Everyday use, tests, and further docs

| Doc | What's inside |
|---|---|
| [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) | Add a business, upload photos, renew, feature, hide, refresh locations |
| [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md) | Everything you still need to fill in |
| [docs/SUPABASE_FREE_PLAN.md](docs/SUPABASE_FREE_PLAN.md) | Free-plan limits, backups, and when to upgrade |
| [docs/LOCATIONS.md](docs/LOCATIONS.md) | Where the location data comes from and how to refresh it |
| [docs/SECURITY_CHECKLIST.md](docs/SECURITY_CHECKLIST.md) | Proof that private data stays private |

| Command | What it does |
|---|---|
| `npm run demo` | Preview the public site with sample data. No Supabase needed. |
| `npm run dev` | Preview the site using your real Supabase project |
| `npm test` | Database security tests and unit tests, offline |
| `npm run test:live` | Security checks against your live Supabase project |
| `npm run import:psgc` | Rebuild the location files from the PSGC |

**Changing text:** all public website text is in `public/assets/js/i18n/en.js`. The Filipino version is `fil.js` next to it: change both together (`npm test` tells you if one is missing something). Visitors switch with the FIL / EN button; `language` in `config.js` is what they see first. Terms and Privacy are in English in both. The admin dashboard is English-only, since only you use it.

## How the security works

- The browser only ever has the **public** key. What it can do is decided by **Row Level Security (RLS)** rules inside the database (`001_schema.sql`):
  - Visitors can read **only** listings that are *active*, *started*, and *not expired*, and only their public columns. They can also read categories, packages, active locations, and photos of visible listings.
  - Owner names and contacts, notes, consent and payments live in **separate tables that visitors can never read**.
  - Every change (insert, update, delete, upload) requires a logged-in account that is listed in `public.admins`.
- Photo storage is public to **read**, and only admins can upload or delete. Files are limited to 2 MB of WebP, JPEG or PNG.
- All text from the database is **escaped** before it's shown (`public/assets/js/lib/html.js`), and links are checked so only `http(s)` links can be used, which blocks `javascript:` tricks.
- Security headers are in `public/_headers` (and, for business pages made by the Function, in `functions/_lib/shared.js`; keep the two the same). The Content-Security-Policy lets the browser load scripts, styles and fonts only from the site itself, blocks inline styles, and turns on **Trusted Types**: in Chrome and Edge, HTML can only reach the page through `mount()` / `append()` in `html.js`, so a forgotten escape is refused instead of becoming a hole. Other sites can't open the site in a frame or keep a handle on its window, and can only embed its share image, icons and manifest. Details: `docs/SECURITY_CHECKLIST.md`.
- The admin page itself is public code, but without logging in as an admin it shows only the sign-in form, and the database refuses everything.

## Growing into the KapitBiz Suite

The schema is built so new features **attach to businesses without changing existing tables**. For example:

```sql
create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, price_php numeric(12,2), created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table public.products enable row level security;
-- then add a "public reads products of live businesses" policy and an "admins manage" policy,
-- copying the business_photos policies in 001_schema.sql.
```

The same pattern works for promos, inquiries and click events. Businesses already have optional `latitude`/`longitude` (the map on their page), which a "near me" search could use too. Front-end code is split into `lib/`, `components/` and `pages/`, so a new tool can be a new page module.
