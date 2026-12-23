// The member's own cat photos. They stay in this browser.
import { readStored, store } from '../../../shared/storage.js';
import { signedInEmail } from '../../../shop/scripts/members/members.js';

const SIDE = 640;

const keyOf = (catId) => `catnap-photo-${signedInEmail()}-${catId}`;

const SAFE = /^data:image\/jpeg;base64,[\w+/=]+$/;

export function photoOf(catId) {
  const saved = readStored(keyOf(catId));
  return SAFE.test(saved || '') ? saved : '';
}

export const keepPhoto = (catId, dataUrl) => store(keyOf(catId), dataUrl);

/** A square picture of the middle, small enough to keep. Throws when the file is not a picture. */
export async function squarePhoto(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE });
  canvas
    .getContext('2d')
    .drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      SIDE,
      SIDE,
    );
  return canvas.toDataURL('image/jpeg', 0.8);
}

export async function photoFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    return await squarePhoto(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** For trying the app without a cat: one of our drawings as a photo. */
export function photoFromDrawing(svg) {
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', SIDE);
  copy.setAttribute('height', SIDE);
  const isAwake = copy.classList.contains('awake'); // the page's stylesheet does not reach into a picture
  for (const eyes of copy.querySelectorAll(isAwake ? '.eyes-closed' : '.eyes-open')) eyes.remove();
  return squarePhoto(`data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`);
}
