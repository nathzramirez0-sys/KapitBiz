// The sums behind "Crop or rotate" (crop.js). A box is { x, y, w, h } in shares of the picture (0 to 1).
// ratio: width / height of the result in pixels, or null for a free shape. W, H: the picture in pixels.

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
export const FULL = { x: 0, y: 0, w: 1, h: 1 };
const LEAST = 80;   // pixels: a smaller piece would only be blurry

const least = (W, H) => ({ w: Math.min(1, LEAST / W), h: Math.min(1, LEAST / H) });

/** The largest box of this shape around the same middle, inside the picture. */
export function fitRatio(box, ratio, W, H) {
  if (!ratio) return box;
  const share = ratio * (H / W);         // width / height, in shares
  let w = Math.min(1, Math.max(box.w, box.h * share)); let h = w / share;
  if (h > 1) { h = 1; w = share; }
  return { x: clamp(box.x + box.w / 2 - w / 2, 0, 1 - w), y: clamp(box.y + box.h / 2 - h / 2, 0, 1 - h), w, h };
}

/** The box after the picture itself is turned a quarter to the right (or left). */
export const turnBox = ({ x, y, w, h }, right) => (right ? { x: 1 - y - h, y: x, w: h, h: w } : { x: y, y: 1 - x - w, w: h, h: w });

export const moveBox = (b, dx, dy) => ({ ...b, x: clamp(b.x + dx, 0, 1 - b.w), y: clamp(b.y + dy, 0, 1 - b.h) });

/** Pull a corner ('nw', 'ne', 'sw', 'se'); the opposite corner stays where it is. */
export function pullCorner(b, corner, dx, dy, ratio, W, H) {
  const min = least(W, H);
  const west = corner.includes('w'); const north = corner.includes('n');
  const right = b.x + b.w; const bottom = b.y + b.h;
  const roomX = west ? right : 1 - b.x; const roomY = north ? bottom : 1 - b.y;
  let w = clamp(b.w + (west ? -dx : dx), min.w, roomX);
  let h = clamp(b.h + (north ? -dy : dy), min.h, roomY);
  if (ratio) {
    const share = ratio * (H / W);
    // Follow the direction that was pulled the most, then keep it inside the picture
    if (Math.abs(dx) * W >= Math.abs(dy) * H) h = w / share; else w = h * share;
    const fit = Math.min(1, roomX / w, roomY / h);
    w *= fit; h *= fit;
  }
  return { x: west ? right - w : b.x, y: north ? bottom - h : b.y, w, h };
}
