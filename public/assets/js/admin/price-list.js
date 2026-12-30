// The price list in the listing form: rows of a name and a price, and "Paste a whole list".
import { html, mount, append } from '../lib/html.js';
import { icon } from './icons.js';
import { makeSortable } from './sortable.js';
import { parsePriceLine } from './price-lines.js';

export const MAX_ROWS = 60;      // the same as the check in the database (001_schema.sql)
const NAME = 80; const PRICE = 30;

/** Draws the rows in box. onChange runs after a row is added, moved or removed (typing already gives input events). */
export function priceEditor(box, saved, onChange) {
  let n = 0;
  const row = ({ name = '', price = '' } = {}) => { n += 1; return html`<li class="price-row" data-row="${n}">
    <button type="button" class="price-grip" data-grip aria-label="Move this row. Use the up and down arrow keys, or drag." title="Drag to change the order">${icon('grip')}</button>
    <input class="input" data-price-name data-mark="price-${n}" maxlength="${NAME}" value="${name}" aria-label="Item or service" placeholder="Item or service">
    <input class="input" data-price maxlength="${PRICE}" value="${price}" aria-label="Price" placeholder="Price">
    <button type="button" class="btn btn-ghost btn-small price-x" data-remove aria-label="Remove this row">${icon('x')}</button></li>`; };
  mount(box, html`<ul class="price-rows">${(saved?.length ? saved : [{}, {}, {}]).map(row)}</ul><p class="sr-only" role="status" data-place></p>
    <button type="button" class="btn btn-soft btn-small" data-add>${icon('plus')}Add a row</button>
    <details class="hint-box price-paste"><summary>${icon('chevron-down')}Paste a whole list</summary>
      <label class="field-label" for="price-text">One item per line, with the price at the end</label>
      <textarea class="input" id="price-text" data-mark="price-text" rows="5" placeholder="Pork sisig - 180&#10;Bulalo for 2 - 350"></textarea>
      <button type="button" class="btn btn-small" data-paste>Add these lines</button> <span class="small muted" role="status" data-said></span></details>`);
  const list = box.querySelector('.price-rows');
  const $ = (s) => box.querySelector(s);
  const rows = () => [...list.children].map((li) => ({
    id: li.dataset.row, name: li.querySelector('[data-price-name]').value.trim(), price: li.querySelector('[data-price]').value.trim() }));
  const changed = () => { $('[data-add]').disabled = list.children.length >= MAX_ROWS; onChange(); };
  const add = (values = [{}], focus = true) => {
    const before = list.children.length;
    append(list, html`${values.slice(0, MAX_ROWS - before).map(row)}`);
    changed();
    if (focus) list.children[before]?.querySelector('input').focus();
    return list.children.length - before;
  };
  $('[data-add]').addEventListener('click', () => add());
  $('[data-paste]').addEventListener('click', () => {
    const text = $('#price-text');
    const lines = text.value.split(/\r?\n/).filter(parsePriceLine);
    if (!lines.length) { $('[data-said]').textContent = 'Paste or type the list first.'; return; }
    for (const li of [...list.children]) if (![...li.querySelectorAll('input')].some((i) => i.value.trim())) li.remove();   // the empty rows
    // What is too long or does not fit stays in the box: nothing is cut off or lost without a word
    const room = MAX_ROWS - list.children.length;
    const found = []; const long = []; const over = [];
    for (const s of lines) {
      const r = parsePriceLine(s);
      if (r.name.length > NAME || r.price.length > PRICE) long.push(s); else if (found.length < room) found.push(r); else over.push(s);
    }
    text.value = [...long, ...over].join('\n');
    add(found, false);
    $('[data-said]').textContent = [found.length ? `${found.length} added. Check the names and prices above.` : 'Nothing added.',
      long.length && `${long.length} too long: a name can have ${NAME} letters, a price ${PRICE}. Make ${long.length === 1 ? 'it' : 'them'} shorter.`,
      over.length && `A list has room for ${MAX_ROWS}, so ${over.length} did not fit.`].filter(Boolean).join(' ');
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('[data-remove]')?.closest('li');
    if (!li) return;
    const next = li.nextElementSibling || li.previousElementSibling;
    li.remove();
    changed();
    (next?.querySelector('input') || $('[data-add]')).focus();
  });
  // Enter goes on to the next box, like Tab, instead of saving the form
  list.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches('input')) return;
    e.preventDefault();
    const all = [...list.querySelectorAll('input')];
    const next = all[all.indexOf(e.target) + 1];
    if (next) next.focus(); else if (list.children.length < MAX_ROWS) add();
  });
  // The handle has the focus: the arrow keys move its row
  list.addEventListener('keydown', (e) => {
    const li = e.target.closest('[data-grip]')?.closest('li');
    const next = li && { ArrowUp: li.previousElementSibling, ArrowDown: li.nextElementSibling }[e.key];
    if (!li || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    if (!next) return;
    if (e.key === 'ArrowUp') next.before(li); else next.after(li);
    e.target.focus();   // moving it in the page can take the focus away
    changed();
    $('[data-place]').textContent = `Row ${[...list.children].indexOf(li) + 1} of ${list.children.length}`;
  });
  makeSortable(list, changed);
  return {
    /** Every row as it is on the screen, for the checks: [{ id, name, price }] */
    rows,
    /** Lines in the paste box that are not added yet: saving would lose them. */
    waiting: () => $('#price-text').value.trim(),
    /** What to save: the filled-in rows, or null. */
    read() { const out = rows().filter((r) => r.name).map(({ name, price }) => ({ name, price })); return out.length ? out : null; },
  };
}
