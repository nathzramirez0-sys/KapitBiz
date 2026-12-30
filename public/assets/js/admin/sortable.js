// Dragging the items of a list into another order (the photos of a listing), with a mouse, a finger or
// a pen. Only the handle ([data-grip]) starts a drag, so a finger anywhere else still scrolls the page.
// Keyboard and screen readers use something else: the buttons next to it (photos), or arrow keys on it (prices).

/** The list with the item at `from` moved to place `to`. */
export function moved(list, from, to) {
  const out = [...list];
  out.splice(to, 0, ...out.splice(from, 1));
  return out;
}

const START = 6;     // pixels; less is a press, not a drag
const EDGE = 90;     // this close to the top or bottom of the screen, the page scrolls along
const SPEED = 0.7;   // pixels per millisecond

/** list: the <ul>. onDrop(from, to) runs once, when an item is let go in another place. */
export function makeSortable(list, onDrop) {
  list.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('[data-grip]');
    if (!grip || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();   // no text selection, no picture dragging
    const item = grip.closest('li');
    const items = [...list.children];
    const from = items.indexOf(item);
    let y = e.clientY;                                            // the pointer, from the top of the screen
    const offset = y - item.getBoundingClientRect().top;          // where the item was picked up
    const y0 = y;
    let dragging = false; let frame = 0; let last = 0;

    /** Keep the item under the pointer; when it passes the middle of a neighbour, that one changes sides.
     *  (Not the item itself: taking the touched element out of the page can end a finger's drag.) */
    const follow = () => {
      item.style.transform = '';
      const top = y - offset;
      for (let near = item.previousElementSibling; near; near = item.previousElementSibling) {
        const r = near.getBoundingClientRect();
        if (top > r.top + r.height / 2) break;
        item.after(near);
      }
      for (let near = item.nextElementSibling; near; near = item.nextElementSibling) {
        const r = near.getBoundingClientRect();
        if (top + item.offsetHeight < r.top + r.height / 2) break;
        item.before(near);
      }
      item.style.transform = `translateY(${top - item.getBoundingClientRect().top}px)`;
    };
    const scroll = (now) => {
      const step = SPEED * Math.min(now - last, 50);
      last = now;
      // Only towards the edge you are moving to: an item picked up near the top can still go down
      const by = y < EDGE && y < y0 ? -step : y > innerHeight - EDGE && y > y0 ? step : 0;
      if (by) { window.scrollBy({ top: by, behavior: 'instant' }); follow(); }
      frame = requestAnimationFrame(scroll);
    };
    const stop = (keep) => {
      cancelAnimationFrame(frame);
      ac.abort();
      item.classList.remove('is-dragged');
      item.style.transform = '';
      if (!keep) { item.before(...items.slice(0, from)); item.after(...items.slice(from + 1)); return; }
      const to = [...list.children].indexOf(item);
      if (to !== from) onDrop(from, to);
    };

    const ac = new AbortController();
    const on = (type, fn) => window.addEventListener(type, fn, { signal: ac.signal });
    on('pointermove', (m) => {
      if (m.pointerId !== e.pointerId) return;
      y = m.clientY;
      if (!dragging) {
        if (Math.abs(y - y0) < START) return;
        dragging = true;
        item.classList.add('is-dragged');
        last = performance.now();
        frame = requestAnimationFrame(scroll);
      }
      follow();
    });
    on('pointerup', (u) => { if (u.pointerId === e.pointerId) stop(true); });
    on('pointercancel', (u) => { if (u.pointerId === e.pointerId) stop(false); });
    on('blur', () => stop(false));
    on('keydown', (k) => { if (k.key === 'Escape') stop(false); });
  });
}
