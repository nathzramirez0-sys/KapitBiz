#!/usr/bin/env node
/**
 * KapitBiz — PSGC location import script
 * ---------------------------------------
 * Builds the region > province > city/municipality list from the
 * Philippine Standard Geographic Code (PSGC) of the Philippine Statistics
 * Authority (PSA), and writes two files:
 *
 *   data/psgc/locations.csv          -> upload in Admin > Locations > Import CSV
 *   supabase/seed/002_locations.sql  -> or paste into the Supabase SQL Editor
 *
 * Both files contain the same rows. Importing is an "upsert" keyed on the
 * official PSGC code, so you can run it again whenever PSA publishes an
 * update: names are refreshed, new places are added, nothing is deleted, and
 * any location you deactivated stays deactivated.
 *
 * USAGE (run from the project folder)
 *   node scripts/psgc/import-psgc.mjs
 *       Downloads from psgc.cloud (a maintained open copy of PSA's PSGC).
 *
 *   node scripts/psgc/import-psgc.mjs --from-psa-csv "C:\path\PSGC-datafile.csv"
 *       Reads PSA's official datafile. Download the Excel file from
 *       https://psa.gov.ph/classification/psgc , open the sheet that lists all
 *       codes (usually named "PSGC"), File > Save As > "CSV UTF-8", then run.
 *       Note: in PSA's own file, highly urbanized and independent component
 *       cities (e.g. Cebu City) are not part of any province, so they get no
 *       province and their URLs use the region slug. The default psgc.cloud
 *       source places them inside the province they are geographically in.
 *
 *   Add --dry-run to print a summary without writing files.
 */
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT_CSV = resolve(ROOT, 'data/psgc/locations.csv');
const OUT_SQL = resolve(ROOT, 'supabase/seed/002_locations.sql');
const API = 'https://psgc.cloud/api';

// First URL segments the website already uses. A province/region slug must never equal one of these.
const RESERVED = new Set(['b', 'directory', 'packages', 'pricing', 'contact', 'how-it-works', 'about', 'faq',
  'terms', 'privacy', 'admin', 'assets', 'sitemap.xml', 'robots.txt', 'api', 'search', 'favicon.svg']);

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };

// ---------- helpers ----------
export function slugify(text) {
  return String(text)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '') // ñ -> n, é -> e
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
/** Repairs text that was UTF-8 but got decoded as Latin-1 somewhere upstream ("PiÃ±as" -> "Piñas"). */
export function fixMojibake(s) {
  if (!/[ÃÂ][\u0080-ÿ]/.test(s)) return s;
  const fixed = Buffer.from(s, 'latin1').toString('utf8');
  return fixed.includes('�') ? s : fixed;
}
const clean = (s) => fixMojibake(String(s ?? '')).replace(/\s+/g, ' ').trim();

// Cities the mirror places in a province they do not belong to, even geographically.
// (Isabela City is on Basilan island, not in Zamboanga Sibugay.) Add PSGC codes here if you spot more.
const NO_GEO_PROVINCE = new Set(['0990101000']);

/** "City of Cebu" -> "Cebu City" (how people actually say it). */
export function displayCityName(name) {
  const n = clean(name);
  const m = n.match(/^City of (.+)$/i);
  return m ? `${m[1]} City` : n;
}

/** "Region VII (Central Visayas)" -> { name: "Central Visayas", short: "Region VII" } */
export function splitRegionName(code, raw) {
  const n = clean(raw);
  if (code.startsWith('13')) return { name: 'Metro Manila', short: 'NCR', slug: 'metro-manila' };
  const m = n.match(/^(.*?)\s*\((.+)\)\s*$/);
  let name = m ? m[2] : n;
  let short = m ? m[1] : n;
  if (/^Cordillera/i.test(n) || /\(CAR\)/.test(n)) { name = 'Cordillera (CAR)'; short = 'CAR'; }
  if (/^Bangsamoro/i.test(n) || /BARMM/.test(n)) { name = 'BARMM (Bangsamoro)'; short = 'BARMM'; }
  if (/^MIMAROPA/i.test(name)) { name = 'MIMAROPA'; short = 'Region IV-B'; }
  const slug = slugify(name.replace(/\b(region)\b/i, '').replace(/\(.*?\)/g, '')) || slugify(name);
  return { name, short, slug };
}

async function getJson(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'KapitBiz-PSGC-import/1.0', Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const body = await res.json();
      return Array.isArray(body) ? body : (body.data ?? body);
    } catch (err) {
      if (i >= tries) throw new Error(`Could not download ${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 800 * i));
    }
  }
}

// ---------- source 1: psgc.cloud ----------
async function fromPsgcCloud() {
  console.log('Downloading regions, provinces and cities/municipalities from psgc.cloud ...');
  const regions = await getJson(`${API}/regions`);
  const provinces = await getJson(`${API}/provinces`);
  const places = await getJson(`${API}/cities-municipalities`);

  // Which province is each city/municipality geographically in?
  const provinceOf = new Map();
  let n = 0;
  for (const p of provinces) {
    n++;
    process.stdout.write(`\r  province membership ${n}/${provinces.length}   `);
    const list = await getJson(`${API}/provinces/${p.code}/cities-municipalities`);
    for (const c of list) provinceOf.set(c.code, p.code);
    await new Promise((r) => setTimeout(r, 120)); // be polite to the free API
  }
  process.stdout.write('\n');

  // Sanity rules for the mirror's province membership:
  //  - a place whose PSGC code starts with the province's code is always in it;
  //  - otherwise (highly urbanized / independent cities) accept the mirror's geographic province
  //    only for a city in the SAME region and not on the NO_GEO_PROVINCE list.
  //    This rejects e.g. Metro Manila cities that the mirror wrongly lists under Sarangani,
  //    and BARMM Special Geographic Area clusters, which have no province.
  const provinceFor = (c) => {
    const ownPrefix = provinces.find((p) => p.code.slice(0, 5) === c.code.slice(0, 5));
    if (ownPrefix) return ownPrefix.code;
    const geo = provinceOf.get(c.code);
    if (!geo || c.type !== 'City' || NO_GEO_PROVINCE.has(c.code)) return null;
    return geo.slice(0, 2) === c.code.slice(0, 2) ? geo : null;
  };

  return {
    regions: regions.map((r) => ({ code: r.code, rawName: r.name })),
    provinces: provinces.map((p) => ({ code: p.code, name: clean(p.name), regionPrefix: p.code.slice(0, 2) })),
    places: places
      .filter((c) => ['City', 'Mun', 'SGU'].includes(c.type)) // skip Manila's sub-municipalities
      .map((c) => ({
        code: c.code,
        officialName: clean(c.name),
        type: c.type === 'City' ? 'city' : 'municipality',
        regionPrefix: c.code.slice(0, 2),
        provinceCode: provinceFor(c),
      })),
  };
}

// ---------- source 2: PSA datafile saved as CSV ----------
function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function fromPsaCsv(path) {
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '');
  const rows = parseCsv(text);
  const headerIdx = rows.findIndex((r) => r.some((c) => /psgc/i.test(c)) && r.some((c) => /geographic level/i.test(c)));
  if (headerIdx < 0) throw new Error('Could not find the header row (needs a "PSGC" code column and a "Geographic Level" column).');
  const h = rows[headerIdx].map((c) => c.trim().toLowerCase());
  const iCode = h.findIndex((c) => c.includes('psgc'));
  const iName = h.findIndex((c) => c === 'name');
  const iLevel = h.findIndex((c) => c.includes('geographic level'));
  if (iName < 0) throw new Error('Could not find a "Name" column.');
  const data = rows.slice(headerIdx + 1).map((r) => ({
    code: String(r[iCode] || '').replace(/\D/g, '').padStart(10, '0'),
    name: clean(r[iName]), level: clean(r[iLevel]),
  })).filter((r) => r.code !== '0000000000' && r.name);

  const regions = data.filter((r) => /^reg/i.test(r.level)).map((r) => ({ code: r.code, rawName: r.name }));
  const provinces = data.filter((r) => /^prov/i.test(r.level)).map((r) => ({ code: r.code, name: r.name, regionPrefix: r.code.slice(0, 2) }));
  const provByPrefix = new Map(provinces.map((p) => [p.code.slice(0, 5), p.code]));
  const places = data.filter((r) => /^(city|mun|sgu)/i.test(r.level)).map((r) => ({
    code: r.code,
    officialName: r.name,
    type: /^city/i.test(r.level) ? 'city' : 'municipality',
    regionPrefix: r.code.slice(0, 2),
    provinceCode: provByPrefix.get(r.code.slice(0, 5)) || null,
  }));
  return { regions, provinces, places };
}

// ---------- normalize ----------
function build({ regions, provinces, places }) {
  const regionByPrefix = new Map();
  const usedAreaSlugs = new Map(); // slug -> owner code
  const claim = (slug, code, label) => {
    let s = slug; let k = 2;
    while (RESERVED.has(s) || (usedAreaSlugs.has(s) && usedAreaSlugs.get(s) !== code)) s = `${slug}-${k++}`;
    if (s !== slug) console.warn(`  note: ${label} slug "${slug}" was taken, using "${s}"`);
    usedAreaSlugs.set(s, code);
    return s;
  };

  for (const r of regions) {
    const info = splitRegionName(r.code, r.rawName);
    regionByPrefix.set(r.code.slice(0, 2), { code: r.code, ...info, slug: claim(info.slug, r.code, `region ${info.name}`) });
  }
  const provinceByCode = new Map();
  for (const p of provinces) {
    const region = regionByPrefix.get(p.regionPrefix);
    if (!region) { console.warn(`  skipped province ${p.name}: unknown region`); continue; }
    provinceByCode.set(p.code, { ...p, region, slug: claim(slugify(p.name), p.code, `province ${p.name}`) });
  }

  const out = [];
  const seen = new Map(); // area|slug -> code
  for (const c of places) {
    const region = regionByPrefix.get(c.regionPrefix);
    if (!region) { console.warn(`  skipped ${c.officialName}: unknown region`); continue; }
    const province = c.provinceCode ? provinceByCode.get(c.provinceCode) : null;
    const name = displayCityName(c.officialName);
    const areaSlug = province ? province.slug : region.slug;
    let slug = slugify(name); let k = 2;
    while (seen.has(`${areaSlug}|${slug}`)) slug = `${slugify(name)}-${k++}`;
    seen.set(`${areaSlug}|${slug}`, c.code);
    out.push({
      region_code: region.code, region_name: region.name, region_short: region.short, region_slug: region.slug,
      province_code: province ? province.code : '', province_name: province ? province.name : '', province_slug: province ? province.slug : '',
      code: c.code, name, official_name: c.officialName, type: c.type, slug, area_slug: areaSlug,
    });
  }
  out.sort((a, b) => a.region_code.localeCompare(b.region_code) || a.province_name.localeCompare(b.province_name) || a.name.localeCompare(b.name));
  return out;
}

const COLUMNS = ['region_code', 'region_name', 'region_short', 'region_slug', 'province_code', 'province_name',
  'province_slug', 'code', 'name', 'official_name', 'type', 'slug', 'area_slug'];
const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

function writeOutputs(rows, sourceLabel) {
  const csv = [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
  const json = JSON.stringify(rows.map((r) => Object.fromEntries(COLUMNS.map((c) => [c, r[c]]))));
  const stamp = new Date().toISOString().slice(0, 10);
  const sql = `-- KapitBiz: Philippine locations (PSGC)
-- Generated ${stamp} from ${sourceLabel} by scripts/psgc/import-psgc.mjs
-- ${rows.length} cities/municipalities. Safe to run again: it updates by PSGC code and never deletes.
-- Run this AFTER 001_schema.sql, in Supabase > SQL Editor > New query > paste > Run.
select public.import_locations($kapitbiz_psgc$${json}$kapitbiz_psgc$::jsonb);
`;
  mkdirSync(dirname(OUT_CSV), { recursive: true });
  mkdirSync(dirname(OUT_SQL), { recursive: true });
  writeFileSync(OUT_CSV, csv, 'utf8');
  writeFileSync(OUT_SQL, sql, 'utf8');
  console.log(`Wrote ${OUT_CSV}\nWrote ${OUT_SQL}`);
}

async function main() {
  const psaPath = opt('--from-psa-csv');
  const source = psaPath ? fromPsaCsv(psaPath) : await fromPsgcCloud();
  const rows = build(source);
  const regions = new Set(rows.map((r) => r.region_code)).size;
  const provinces = new Set(rows.filter((r) => r.province_code).map((r) => r.province_code)).size;
  const noProvince = rows.filter((r) => !r.province_code);
  console.log(`Regions: ${regions}  Provinces: ${provinces}  Cities/municipalities: ${rows.length}`);
  console.log(`Without a province (NCR and independent cities): ${noProvince.length}`);
  if (rows.length < 1500) console.warn('WARNING: fewer than 1,500 cities/municipalities. The source may be incomplete.');
  if (flag('--dry-run')) return;
  writeOutputs(rows, psaPath ? `PSA datafile (${psaPath.split(/[\\/]/).pop()})` : 'psgc.cloud (open copy of PSA PSGC)');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error(`\nImport failed: ${err.message}`); process.exit(1); });
}
