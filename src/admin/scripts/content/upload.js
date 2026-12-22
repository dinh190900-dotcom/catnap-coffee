// Pictures are made smaller here, before they are sent.
import { hasServer } from '../../../shared/content.js';
import { create } from '../../../shared/dom.js';
import { callApi } from '../session/api.js';
import { withSignIn } from '../session/sign-in-again.js';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];
const QUALITY = 0.84;

let running = 0;

export const ACCEPTED_TYPES = ACCEPTED.join();
export const isUploading = () => running > 0;

async function openPicture(file) {
  const error = new Error('This file does not open as a picture. Use JPG, PNG or WebP.');
  if (!ACCEPTED.includes(file.type)) throw error;
  try {
    return await createImageBitmap(file);
  } catch {
    throw error;
  }
}

async function shrink(file, longestSide) {
  const picture = await openPicture(file);
  const scale = Math.min(1, longestSide / Math.max(picture.width, picture.height));
  const canvas = create('canvas', {
    width: Math.max(1, Math.round(picture.width * scale)),
    height: Math.max(1, Math.round(picture.height * scale)),
  });
  canvas.getContext('2d').drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', QUALITY));
}

const asText = (blob) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });

/** Returns the address of the saved picture. In the demo, that is the picture itself. */
export async function uploadPicture(file, longestSide) {
  running += 1;
  try {
    const picture = await shrink(file, longestSide);
    if (!hasServer) return await asText(picture);
    const saved = await withSignIn(() => callApi('POST', 'images', picture));
    return saved.image;
  } finally {
    running -= 1;
  }
}
