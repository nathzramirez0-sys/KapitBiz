// Arrows at the ends of a row that scrolls sideways, for people with a mouse (site.css shows them only to those:
// fingers swipe). An arrow is there only while there is more that way. The row already works with Tab and with a
// screen reader, so the arrows are kept out of both.
import { html, append } from '../lib/html.js';
import { icon } from './icons.js';

export function scrollArrows(list, { signal }) {
  const box = list.parentElement;
  append(box, html`<button class="scroll-arrow scroll-arrow--back" type="button" tabindex="-1" aria-hidden="true" hidden>${icon('chevron-left')}</button>
    <button class="scroll-arrow scroll-arrow--on" type="button" tabindex="-1" aria-hidden="true" hidden>${icon('chevron-right')}</button>`);
  const [back, on] = box.querySelectorAll('.scroll-arrow');
  const show = () => {
    back.hidden = list.scrollLeft < 8;
    on.hidden = list.scrollWidth - list.clientWidth - list.scrollLeft < 8;
  };
  for (const [btn, way] of [[back, -1], [on, 1]]) {
    btn.addEventListener('mousedown', (e) => e.preventDefault());   // the focus stays where it was
    btn.addEventListener('click', () => list.scrollBy({
      left: way * list.clientWidth * 0.7,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    }));
  }
  list.addEventListener('scroll', show, { passive: true });
  const sizes = new ResizeObserver(show); sizes.observe(list);
  const items = new MutationObserver(show); items.observe(list, { childList: true });
  signal.addEventListener('abort', () => { sizes.disconnect(); items.disconnect(); }, { once: true });
  document.fonts?.ready.then(show);
  show();
}
