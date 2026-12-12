/**
 * Trusted Types: the ONE policy ("kapitbiz") that may write HTML and script text into the page.
 *
 * The Content-Security-Policy (public/_headers) says
 *   require-trusted-types-for 'script'; trusted-types kapitbiz
 * so in browsers with Trusted Types (Chrome, Edge) a plain string given to innerHTML,
 * insertAdjacentHTML, a <script>'s text and the other DOM "sinks" is refused: a forgotten
 * esc() fails loudly instead of becoming an XSS hole. Only this policy can make the values those
 * sinks accept, and the browser lets a page create it once.
 *
 * Keep it from becoming an escape hatch:
 *   - trustedHTML() takes ONLY html`` output, in which every database value is already escaped.
 *     Don't call it yourself: use mount() / append() from lib/html.js.
 *   - trustedScript() takes ONLY JSON.stringify output (the JSON-LD in lib/seo.js). It refuses any
 *     text that is not valid JSON, so it can never carry code that runs.
 *   - Both refuse anything that is not a string.
 *   - No script URLs (no createScriptURL): the app loads no script or worker from a URL it builds.
 *     The vendored supabase.js has one `new Worker(URL.createObjectURL(...))`, the realtime
 *     heartbeat worker. It starts only for a client created with realtime { worker: true } once a
 *     realtime channel connects; the admin does neither (and the CSP would block a blob: worker).
 *   - No "default" policy: a sink given a plain string still fails.
 * Without Trusted Types (Safari, Firefox) the same checks run and the plain string is returned,
 * which those browsers' sinks accept as before.
 */
export const POLICY_NAME = 'kapitbiz';

function onlyString(kind, value) {
  if (typeof value !== 'string') throw new TypeError(`${POLICY_NAME} policy: ${kind} must be a string`);
  return value;
}

/** The checks, shared by the real policy and the fallback. */
export const rules = Object.freeze({
  createHTML: (value) => onlyString('HTML', value),
  createScript: (value) => {
    onlyString('script', value);
    try { JSON.parse(value); } catch { throw new TypeError(`${POLICY_NAME} policy: script must be JSON`); }
    return value;
  },
});

/** Creates the policy with the given Trusted Types factory (window.trustedTypes in a browser),
 *  or returns null when there is none. Exported for tests; the app uses the functions below. */
export function createPolicy(factory = globalThis.trustedTypes) {
  return typeof factory?.createPolicy === 'function' ? factory.createPolicy(POLICY_NAME, rules) : null;
}

const policy = createPolicy();

/** html`` output -> TrustedHTML (or the checked string without Trusted Types). */
export const trustedHTML = (value) => (policy ? policy.createHTML(value) : rules.createHTML(value));

/** JSON.stringify output -> TrustedScript (or the checked string without Trusted Types). */
export const trustedScript = (value) => (policy ? policy.createScript(value) : rules.createScript(value));
