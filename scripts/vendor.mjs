#!/usr/bin/env node
// Copies the supabase-js browser build from node_modules into public/assets/vendor/,
// so the admin dashboard does not depend on a third-party CDN.
// To update supabase-js:  npm install --save-dev @supabase/supabase-js@latest  then  npm run vendor
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(resolve(ROOT, 'node_modules/@supabase/supabase-js/package.json'), 'utf8'));
const src = readFileSync(resolve(ROOT, 'node_modules/@supabase/supabase-js/dist/umd/supabase.js'), 'utf8');
const out = resolve(ROOT, 'public/assets/vendor/supabase.js');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `/*! @supabase/supabase-js v${pkg.version} | MIT License | https://github.com/supabase/supabase-js */\n${src}`);
console.log(`Copied supabase-js v${pkg.version} to ${out}`);
