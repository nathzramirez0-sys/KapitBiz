// The choice between light and dark colours: footer (components/layout.js) and admin menu. theme.js applies it.
const KEY = 'kb-theme';
export const LOOKS = ['auto', 'light', 'dark'];

/** auto = the same as the visitor's phone or computer. */
export function look() {
  try { const v = localStorage.getItem(KEY); return LOOKS.includes(v) ? v : 'auto'; } catch { return 'auto'; }
}
/** False when the browser keeps nothing for us: then the choice is left out. */
export const canChooseLook = () => { try { localStorage.getItem(KEY); return true; } catch { return false; } };

const mark = () => document.querySelectorAll('button[data-look]')
  .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.look === look())));

/** Makes every <button data-look="auto|light|dark"> on the page work, now and later. */
export function listenForLook() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-look]');
    if (!b) return;
    try { if (b.dataset.look === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, b.dataset.look); } catch { return; }
    window.dispatchEvent(new Event(KEY));
    mark();
  });
  window.addEventListener('storage', mark);
}
