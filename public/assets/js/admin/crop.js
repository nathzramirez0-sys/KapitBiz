// "Crop or rotate" for a photo: a dialog with the picture, a frame you can move and pull at the corners, and
// buttons to turn it. Everything happens in the browser; the caller saves what comes back.
import { html, openDialog } from './ui.js';
import { icon } from './icons.js';
import { FULL, fitRatio, turnBox, moveBox, pullCorner } from './crop-box.js';

const SHAPES = [['free', 'Free', null], ['card', 'Card shape', 3 / 2], ['square', 'Square', 1]];
const MAX = 2000;   // pixels; photos are saved at 1200, so more would only cost memory

/** Draws a part (box) of the picture, turned `turns` quarters to the right, on a new canvas. */
function piece(source, turns, box, max) {
  const flat = turns % 2 === 1;
  const W = flat ? source.height : source.width; const H = flat ? source.width : source.height;
  const scale = Math.min(1, max / Math.max(box.w * W, box.h * H));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(box.w * W * scale));
  canvas.height = Math.max(1, Math.round(box.h * H * scale));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scale, scale);
  ctx.translate(-box.x * W + W / 2, -box.y * H + H / 2);
  ctx.rotate((turns * Math.PI) / 2);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

/**
 * source: a decoded picture. start: how it is cropped now, the `cut` of an earlier result.
 * Resolves { canvas, cut: { turns, box } }, or null when nothing was changed or it was cancelled.
 */
export function cropDialog(source, start = { turns: 0, box: FULL }) {
  let { turns, box } = start; let shape = 'free';
  const { dialog, close, done } = openDialog(html`<div class="dialog-body">
    <h2>Crop or rotate</h2>
    <div class="crop" id="crop"><div class="crop__pic"><canvas></canvas>
      <div class="crop__frame" tabindex="0" role="group" aria-label="The part that is kept. Move it with the arrow keys; hold Shift to make it larger or smaller.">
        ${['nw', 'ne', 'sw', 'se'].map((c) => html`<span class="crop__corner crop__corner--${c}" data-corner="${c}"></span>`)}</div></div></div>
    <div class="crop__tools">
      <div class="crop__shapes" role="group" aria-label="Shape">${SHAPES.map(([key, label]) => html`<button type="button" class="tab" data-shape="${key}" aria-pressed="${key === shape}">${label}</button>`)}</div>
      <div class="crop__turn"><button type="button" class="btn btn-ghost" data-turn="-1">${icon('rotate-ccw')}<span class="sr-only">Turn left</span></button>
        <button type="button" class="btn btn-ghost" data-turn="1">${icon('rotate-cw')}<span class="sr-only">Turn right</span></button>
        <button type="button" class="btn btn-ghost" data-whole>Whole photo</button></div>
    </div>
    <p class="field-hint crop__note" id="crop-size" role="status"></p>
    <div class="dialog-actions"><button type="button" class="btn btn-ghost" data-close>Cancel</button>
      <button type="button" class="btn btn-primary" id="crop-save">Save photo</button></div>
  </div>`, { wide: true });
  const $ = (s) => dialog.querySelector(s);
  const pic = $('.crop__pic'); const frame = $('.crop__frame');
  const size = () => (turns % 2 ? { W: source.height, H: source.width } : { W: source.width, H: source.height });
  const ratio = () => SHAPES.find(([key]) => key === shape)[2];

  const showFrame = () => {
    for (const [k, v] of Object.entries({ left: box.x, top: box.y, width: box.w, height: box.h })) frame.style[k] = `${v * 100}%`;
    const { W, H } = size();
    const w = Math.round(box.w * W); const h = Math.round(box.h * H);
    $('#crop-size').textContent = Math.max(w, h) < 700 ? `Only ${w} by ${h} dots: this may look blurry.` : '';
  };
  const showPicture = () => {
    const { W, H } = size();
    $('canvas').replaceWith(piece(source, turns, FULL, 1100));
    pic.style.aspectRatio = `${W} / ${H}`;
    // As large as fits: the full width, or the height of the dialog's picture area
    pic.style.width = `min(100%, calc(${(W / H).toFixed(4)} * min(48dvh, 440px)))`;
    showFrame();
  };
  showPicture();
  const change = (next) => { box = next; showFrame(); };

  frame.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return;
    e.preventDefault(); frame.focus({ preventScroll: true });
    frame.setPointerCapture(e.pointerId);
    const corner = e.target.dataset.corner;
    const from = box; const area = pic.getBoundingClientRect(); const { W, H } = size();
    const move = (m) => {
      const dx = (m.clientX - e.clientX) / area.width; const dy = (m.clientY - e.clientY) / area.height;
      change(corner ? pullCorner(from, corner, dx, dy, ratio(), W, H) : moveBox(from, dx, dy));
    };
    const stop = () => { frame.removeEventListener('pointermove', move); frame.removeEventListener('pointerup', stop); frame.removeEventListener('pointercancel', stop); };
    frame.addEventListener('pointermove', move);
    frame.addEventListener('pointerup', stop);
    frame.addEventListener('pointercancel', stop);
  });
  frame.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
    if (!step) return;
    e.preventDefault();
    const { W, H } = size();
    change(e.shiftKey ? pullCorner(box, 'se', ...step, ratio(), W, H) : moveBox(box, ...step));
  });
  dialog.querySelectorAll('[data-shape]').forEach((btn) => btn.addEventListener('click', () => {
    shape = btn.dataset.shape;
    dialog.querySelectorAll('[data-shape]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const { W, H } = size();
    change(fitRatio(box, ratio(), W, H));
  }));
  dialog.querySelectorAll('[data-turn]').forEach((btn) => btn.addEventListener('click', () => {
    const right = btn.dataset.turn === '1';
    turns = (turns + (right ? 1 : 3)) % 4;
    const { W, H } = size();
    box = fitRatio(turnBox(box, right), ratio(), W, H);
    showPicture();
  }));
  $('[data-whole]').addEventListener('click', () => { $('[data-shape="free"]').click(); change(FULL); });
  $('#crop-save').addEventListener('click', () => {
    const same = turns === start.turns && Object.keys(FULL).every((k) => Math.abs(box[k] - start.box[k]) < 0.002);
    close(same ? null : { canvas: piece(source, turns, box, MAX), cut: { turns, box } });
  });
  return done;
}
