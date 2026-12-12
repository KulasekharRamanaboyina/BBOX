'use client';

import { IMAGE_MIME, normalizeMime } from './file-rules';

const MAX_SOURCE_BYTES = 10 * 1024 * 1024;

/**
 * Read an image file, centre-crop it to a square and scale it down so it can be
 * stored as a small profile picture. Returns a data URL (JPEG/WebP).
 */
export async function fileToSquareDataUrl(file: File, size = 256): Promise<string> {
  const mime = normalizeMime(file);
  if (!IMAGE_MIME.includes(mime as (typeof IMAGE_MIME)[number])) {
    throw new Error('Choose a JPG, PNG, WebP or GIF image.');
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new Error('That image is over 10 MB. Choose a smaller one.');
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('That image could not be read.'));
      el.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.min(size, side);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not process the image.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
    const webp = canvas.toDataURL('image/webp', 0.85);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
