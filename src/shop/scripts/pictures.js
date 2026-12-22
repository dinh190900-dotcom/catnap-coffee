// The picture of a dish, product or cat: the owner's photo if there is one, else a drawing.
import { createSvg } from '../../shared/dom.js';
import { copyDrawing, drawing, findDrawing } from '../../shared/drawings.js';
import { safePicture } from './content.js';

// The water bottle is drawn in sage. These swaps turn it blue or pink.
const PRODUCT_COLOURS = {
  Blue: [
    ['#b9cbb0', '#b5cfe2'],
    ['#8fa885', '#86a9c4'],
    ['#4d6345', '#3f5f78'],
  ],
  Pink: [
    ['#b9cbb0', '#f0c4c1'],
    ['#8fa885', '#d79a96'],
    ['#4d6345', '#86504d'],
  ],
};

/** Puts a photo in a frame that takes the same space as the drawing it replaces. */
function framedPhoto(url, { view, x = 0, y = 0, width, height, corner = 0, className = '' }) {
  const box = { x, y, width, height };
  const picture = createSvg('svg', {
    viewBox: `0 0 ${view[0]} ${view[1]}`,
    'aria-hidden': 'true',
    class: className,
  });
  const clip = createSvg('clipPath', { id: 'photo' });
  clip.append(createSvg('rect', { ...box, rx: corner }));
  picture.append(
    clip,
    createSvg('image', {
      href: url,
      ...box,
      preserveAspectRatio: 'xMidYMid slice',
      'clip-path': 'url(#photo)',
    }),
  );
  return copyDrawing(picture);
}

function itemPicture(item, kind, fallback) {
  const url = safePicture(item.image);
  return url
    ? framedPhoto(url, { view: [200, 236], x: 24, y: 46, width: 152, height: 180, corner: 14 })
    : drawing(kind, item.art, fallback);
}

export const dishPicture = (dish) => itemPicture(dish, 'menu', 'latte');

export const productPicture = (product, options = []) =>
  copyDrawing(itemPicture(product, 'goods', 'mug'), PRODUCT_COLOURS[options[0]]);

/**
 * The words beside a drawn drink, such as "36 ml espresso". They were written for the first
 * recipe, so they are left out once the owner has changed the ingredients or the picture.
 */
export function pictureLabels(dish) {
  const template = findDrawing('menu', dish.art);
  const sameRecipe = template && template.dataset.ingredients === JSON.stringify(dish.contains);
  return sameRecipe && !safePicture(dish.image) ? JSON.parse(template.dataset.labels || '[]') : [];
}

/** The head only: for the member card and the list of favourites. */
export function catFace(cat) {
  const url = safePicture(cat.image);
  return url
    ? framedPhoto(url, { view: [48, 44], x: 4, y: 2, width: 40, height: 40, corner: 20 })
    : drawing('faces', cat.art, 'Miso');
}

/** The sleeping cat on a staff badge. */
export function catPortrait(cat) {
  const url = safePicture(cat.image);
  if (!url) return drawing('cats', cat.art, 'Miso');
  return framedPhoto(url, {
    view: [220, 104],
    x: 58,
    width: 104,
    height: 104,
    corner: 14,
    className: 'cat-portrait',
  });
}

/** One of the three photos in a cat's album. */
export function albumPicture(cat, url, index) {
  return safePicture(url)
    ? framedPhoto(url, { view: [200, 200], width: 200, height: 200 })
    : drawing('photos', `${cat.art}-${index}`, `Miso-${index}`);
}
