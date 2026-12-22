// A cat's profile: an album, a few facts and notes for visitors.
import { create } from '../../../shared/dom.js';
import { safePicture } from '../content.js';
import { albumPicture } from '../pictures.js';
import { factList, openDetail, textList } from './detail.js';

/** Photos that the owner left empty are not shown. With none at all, the badge picture is used. */
function albumPhotos(cat) {
  const filled = cat.photos
    .map((photo, index) => ({ ...photo, index }))
    .filter((photo) => safePicture(photo.image) || photo.text);
  return filled.length ? filled : [{ image: cat.image, text: cat.name, index: 0 }];
}

function album(cat) {
  const photos = albumPhotos(cat);
  const captions = photos.map((photo) => photo.text).filter(Boolean);
  return create(
    'div',
    {
      className: 'album',
      role: 'img',
      ariaLabel: `Pictures of ${cat.name}: ${captions.join(', ')}`,
      data: { count: photos.length },
    },
    ...photos.map((photo) =>
      create(
        'figure',
        {},
        albumPicture(cat, photo.image, photo.index),
        create('figcaption', { textContent: photo.text }),
      ),
    ),
  );
}

export function openCatProfile(cat) {
  openDetail({
    name: cat.name,
    text: cat.job,
    note: cat.age,
    picture: album(cat),
    className: 'for-cat',
    body: [
      factList([
        ['Breed', cat.breed],
        ['Loves', cat.loves],
      ]),
      create('h3', { textContent: 'Before you say hello' }),
      textList('ul', 'visitor-notes', cat.notes),
    ],
  });
}
