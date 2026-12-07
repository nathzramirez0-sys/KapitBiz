# Locations (PSGC): where they come from and how to refresh them

KapitBiz uses the **Philippine Standard Geographic Code (PSGC)** of the Philippine Statistics Authority (PSA): **region → province → city/municipality**. Nothing is typed by hand.

Current data: **17 regions, 82 provinces, 1,642 cities and municipalities**, including the Special Geographic Area (BARMM) and Maguindanao del Norte / del Sur.

## How places without a province are handled

- **Metro Manila (NCR)** has no provinces. Its 17 cities and municipality sit directly under the region, and their web addresses use **`metro-manila`**: `/metro-manila/makati-city/food-and-drinks`.
- **Isabela City** (Basilan) is administered outside Basilan province, so it uses its region: `/zamboanga-peninsula/isabela-city`.
- The **8 BARMM Special Geographic Area** municipalities use their region slug.
- Other highly urbanized cities (Cebu City, Davao City, Baguio, …) are listed under the **province they're in geographically**, which is what people expect when browsing: `/cebu/cebu-city`, `/davao-del-sur/davao-city`.

City names are shown the everyday way ("Las Piñas City", not "City of Las Piñas"). The official name is kept too.

## The files

| File | What it is |
|---|---|
| `scripts/psgc/import-psgc.mjs` | Downloads and cleans the PSGC, then writes the two files below |
| `data/psgc/locations.csv` | The cleaned list. Upload it in **Admin → Locations → Re-import from CSV**. |
| `supabase/seed/002_locations.sql` | The same list as SQL, to paste into the Supabase SQL Editor |

Importing is safe to repeat. It matches rows by the official PSGC code, **updates names, adds new places, and never deletes anything**. Places you switched off stay off, and listings are never touched.

## Refresh when PSA publishes an update

PSA updates the PSGC a few times a year, usually with small changes such as a municipality becoming a city or a name change.

1. In the project folder:

```powershell
npm run import:psgc
```

2. It prints the counts (regions, provinces, places) and rewrites the two files. To see the summary without writing anything, run `node scripts/psgc/import-psgc.mjs --dry-run`.
3. Import **one** of them:
   - Admin → **Locations** → **Re-import from CSV** → choose `data/psgc/locations.csv`, **or**
   - Supabase SQL Editor → paste `supabase/seed/002_locations.sql` → Run.
4. Commit the updated files so the repo matches the database.

**When a municipality becomes a city,** its name and web address change (e.g. `…/san-jose` → `…/san-jose-city`). Old links to that town's browse page stop working. Business pages (`/b/…`) are not affected.

## About the data source

The script downloads from **psgc.cloud**, a free, maintained copy of PSA's PSGC. It's a third-party mirror, so the script **checks and fixes** known problems:
- NCR cities and Isabela City listed under the wrong province
- BARMM SGA municipalities listed under Maguindanao del Sur
- garbled letters such as "Las PiÃ±as" → "Las Piñas"

After every refresh, glance at the printed counts. If psgc.cloud is down or looks wrong, use PSA's own file:

1. Download the PSGC Excel file from <https://psa.gov.ph/classification/psgc>.
2. Open the sheet listing all codes (usually "PSGC") → **File → Save As → CSV UTF-8**.
3. Run, with your own file path:

```powershell
node scripts/psgc/import-psgc.mjs --from-psa-csv "C:\Users\YOU\Downloads\PSGC.csv"
```

⚠️ PSA's official file treats highly urbanized cities (Cebu City, Davao City, …) as **outside any province**. If you switch sources after launch, those cities' browse URLs change from `/cebu/cebu-city` to `/central-visayas/cebu-city`. Pick one source and stick with it. The default is psgc.cloud.

## Switching a place off

Admin → **Locations** → search → switch off. It disappears from the public site's search and menus. Businesses already in it keep their location. You'll rarely need this.
