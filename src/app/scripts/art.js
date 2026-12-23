// Pictures as markup: drawings, icons, the cats in every pose.
import { drawing } from '../../shared/drawings.js';
import {
  albumPicture,
  catFace,
  catPortrait,
  dishPicture,
  productPicture,
} from '../../shop/scripts/pictures.js';
import { html, trusted } from './html.js';

const markup = (element) => trusted(element ? element.outerHTML : '');

export const art = (kind, name) => markup(drawing(kind, name));

export const itemArt = (item, chosen = {}) =>
  markup(item.kind === 'product' ? productPicture(item, [chosen.choice]) : dishPicture(item));

export const faceArt = (cat) => markup(catFace(cat));
export const albumArt = (cat, index) => markup(albumPicture(cat, cat.photos[index]?.image, index));

/** A lying cat. `awake` opens its eyes. It rests on the lower edge of its box, and its tail hangs over. */
export const lyingCat = (cat, { awake = false } = {}) =>
  html`<span class="lying${awake ? ' awake' : ''}">${markup(catPortrait(cat))}</span>`;

const ICONS = {
  home: '<path d="M3 11.500C3 9 5 8 6.500 8V6.500q0-2 2-2h9q2 0 2 2V8C21 8 23 9 23 11.500V19H3ZM6.500 8q2 1 2 4v1.500h9V12q0-3 2-4M6 19v2M20 19v2"/>',
  order:
    '<path d="M5 9h13v8q0 4-4 4H9q-4 0-4-4ZM18 11h2.500q2 0 2 2.500T20 16h-2M9 6q-1.500-1.500 0-3M14 6q-1.500-1.500 0-3"/>',
  cats: '<path d="M4 12L5.500 3.500l4.500 3q3-.7 6 0l4.500-3L22 12q1 8-4 9.800-5 2.200-10 0Q3 20 4 12ZM8.500 13.500q1.500 2 3 0M14.500 13.500q1.500 2 3 0"/>',
  card: '<rect x="3" y="6" width="20" height="14" rx="3"/><path d="M7 11h6M7 15h4M16 15.500q0-2 1.700-2t1.700 2-1.700 1.500T16 15.500Z"/>',
  plus: '<path d="M13 6.500v13M6.500 13h13"/>',
  minus: '<path d="M6.500 13h13"/>',
  close: '<path d="M7 7l12 12M19 7L7 19"/>',
  back: '<path d="M16 5.500L8.500 13l7.500 7.500"/>',
  tick: '<path d="M6 13.500l4.500 4.500L20 8"/>',
  camera:
    '<path d="M3 9q0-1.500 1.500-1.500H8.500l1.700-2.500h5.600l1.700 2.500h4Q23 7.500 23 9v10q0 1.500-1.500 1.500h-17Q3 20.500 3 19Z"/><circle cx="13" cy="14" r="4"/>',
};

export const icon = (name) =>
  html`<svg class="icon" viewBox="0 0 26 26" aria-hidden="true">${trusted(ICONS[name])}</svg>`;
