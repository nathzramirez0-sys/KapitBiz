// The script files a page needs before it can start: the entry file and everything it imports with
// a plain "import ... from './x.js'" (files loaded later with import() are not included).
import { readFileSync } from 'node:fs';

const STATIC_IMPORT = /^\s*(?:import|export)\b[^;'"]*?\bfrom\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm;

/** moduleGraph('/assets/js/app.js', publicUrl) -> ['/assets/js/app.js', ...] nearest first. */
export function moduleGraph(entry, publicUrl) {
  const seen = [];
  const queue = [entry];
  while (queue.length) {
    const path = queue.shift();
    if (seen.includes(path)) continue;
    seen.push(path);
    const code = readFileSync(new URL(`.${path}`, publicUrl), 'utf8');
    for (const m of code.matchAll(STATIC_IMPORT)) queue.push(new URL(m[1] || m[2], `http://x${path}`).pathname);
  }
  return seen;
}
