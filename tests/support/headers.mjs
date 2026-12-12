// Reads public/_headers the way Cloudflare does, so tests (and local test proxies) can see the
// headers a path really gets:
//   - a rule is a path pattern line (* matches anything, also "/") and its indented header lines
//   - every rule that matches applies, in file order
//   - "! Name" removes a header set by an earlier matching rule
//   - a header set by several matching rules is joined with ", "
import { readFileSync } from 'node:fs';

export const HEADERS_FILE = new URL('../../public/_headers', import.meta.url);

export function parseHeaders(text = readFileSync(HEADERS_FILE, 'utf8')) {
  const rules = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { rules.push({ pattern: line.trim(), set: [], detach: [] }); continue; }
    const rule = rules.at(-1);
    if (!rule) throw new Error(`_headers: header line before any path: ${line}`);
    const entry = line.trim();
    if (entry.startsWith('!')) { rule.detach.push(entry.slice(1).trim().toLowerCase()); continue; }
    const i = entry.indexOf(':');
    if (i < 1) throw new Error(`_headers: not "Name: value": ${line}`);
    rule.set.push([entry.slice(0, i).trim().toLowerCase(), entry.slice(i + 1).trim()]);
  }
  return rules;
}

const toRegExp = (pattern) => new RegExp(`^${pattern.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);

/** The headers (lower-case names) that a path gets from the rules. */
export function headersFor(path, rules = parseHeaders()) {
  const out = new Map();
  for (const rule of rules) {
    if (!toRegExp(rule.pattern).test(path)) continue;
    for (const name of rule.detach) out.delete(name);
    for (const [name, value] of rule.set) out.set(name, out.has(name) ? `${out.get(name)}, ${value}` : value);
  }
  return Object.fromEntries(out);
}

/** "default-src 'self'; img-src a b" -> { 'default-src': ["'self'"], 'img-src': ['a', 'b'] } */
export function parseCsp(value) {
  return Object.fromEntries(String(value).split(';').map((d) => d.trim()).filter(Boolean)
    .map((d) => { const [name, ...sources] = d.split(/\s+/); return [name.toLowerCase(), sources]; }));
}
