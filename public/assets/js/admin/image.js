/**
 * Resizes photos IN THE BROWSER before upload: max ~1200px (and a ~480px thumbnail),
 * converted to WebP (JPEG if the browser cannot make WebP, e.g. older Safari).
 * This keeps Supabase storage small and pages fast on mobile data.
 */
export const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
export const MAX_INPUT_BYTES = 20 * 1024 * 1024; // 20 MB original
export const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;  // must match the bucket limit in 001_schema.sql

export function validateFile(file) {
  if (!file) return 'No file.';
  if (file.type && !ACCEPTED.includes(file.type)) return `${file.name}: only JPEG, PNG, WebP (or iPhone HEIC) photos are allowed.`;
  if (file.size > MAX_INPUT_BYTES) return `${file.name}: the file is larger than 20 MB.`;
  return null;
}

/** Reads a picture file (or a blob) into something a canvas can draw. */
export async function decode(file, name = file.name) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { /* fall back */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } catch {
    throw new Error(`${name}: this browser cannot read this photo. Save it as JPEG and try again.`);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function render(source, maxSize, quality) {
  const w = source.width; const h = source.height;
  const scale = Math.min(1, maxSize / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  let blob = await toBlob(canvas, 'image/webp', quality);
  if (!blob || blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality);
  return { blob, width: canvas.width, height: canvas.height };
}

/** Returns { large: {blob,width,height}, thumb: {blob,width,height}, ext } */
export async function preparePhoto(file) {
  const problem = validateFile(file);
  if (problem) throw new Error(problem);
  return preparePicture(await decode(file), file.name);
}

/** The same for a picture that is already open: a decoded file, or the canvas from "Crop or rotate". */
export async function preparePicture(source, name = 'Photo') {
  let large = await render(source, 1200, 0.82);
  if (large.blob.size > MAX_OUTPUT_BYTES) large = await render(source, 1000, 0.7);
  if (large.blob.size > MAX_OUTPUT_BYTES) throw new Error(`${name}: still too large after resizing.`);
  const thumb = await render(source, 480, 0.75);
  source.close?.();
  return { large, thumb, ext: large.blob.type === 'image/webp' ? 'webp' : 'jpg' };
}
