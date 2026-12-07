# Supabase free plan: limits and when to upgrade

> **Check the current numbers** at <https://supabase.com/pricing> and in your dashboard under **Usage**. Plans change. The figures below are what the free plan offered when this was written; treat them as approximate.

| Limit (free plan, approx.) | What it means for KapitBiz |
|---|---|
| **Database: 500 MB** | Text is tiny. Locations use about 1–2 MB, and each listing a few KB. Tens of thousands of listings fit. |
| **File storage: 1 GB** | Photos are shrunk before upload to roughly 100–250 KB each (plus a small thumbnail). That's about **4,000–6,000 photos**. This is usually the first limit you'll reach. |
| **Bandwidth (egress): about 5 GB / month** | Every photo view counts. If visitor traffic grows, this fills up before storage does. |
| **Pauses after about 1 week with no activity** | The site then shows "Couldn't load listings" until you restore it in the dashboard. Your data is kept. The GitHub Action in README Step 10 helps prevent this. |
| **No downloadable backups** | Paid plans include daily backups. On the free plan, make your own (below). |
| **2 free projects per account** | Enough for this site plus one test project. |

## Keep an eye on it

- Supabase dashboard → **Usage**: database size, storage and egress for this billing period.
- Supabase emails you as you approach a limit.
- Admin → **Dashboard** shows how many listings you have; Supabase → **Storage** shows the photo bucket's size.

## Back up your data yourself (monthly)

1. **Payments:** Admin → Payments → each month → **Download CSV**.
2. **Everything else:** Supabase → **Table Editor** → pick a table (`businesses`, `business_private`, `payments`, …) → **Export** / *Download as CSV*.
3. Keep the CSVs somewhere private, like Google Drive. **They contain owners' personal data**, so don't put them in the GitHub repo. (`.gitignore` won't stop you if you copy them into the project folder.)

## When to upgrade to Pro

Upgrade (Supabase → **Billing**) when **any** of these happen:

- You have paying customers and **can't afford the site going down** because of pausing. Pro projects don't pause.
- Storage passes about **800 MB**, or egress keeps going above about **80%** each month.
- You want **automatic daily backups**.

The code doesn't change when you upgrade. Same project, same keys.

## Cloudflare Pages (hosting) free plan

The static site is served from Cloudflare's network. The free plan has generous static bandwidth. The small server functions (`sitemap.xml`, `robots.txt` and business link previews) count against a daily request limit for Workers/Functions, around 100,000 a day, which is far beyond what a new directory needs. Builds are limited per month; each `git push` is one. Check <https://developers.cloudflare.com/pages/platform/limits/> for current numbers.

## Making photos go further

- The site already serves small thumbnails on cards and the full image only on the business page.
- Lower a package's photo limit in Admin → Packages if storage gets tight.
- Delete photos of listings that won't renew. A hidden listing's photos still use storage.
