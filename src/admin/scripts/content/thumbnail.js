// The small picture in the lists and beside the picture fields.
import { create } from '../../../shared/dom.js';
import { drawing } from '../../../shared/drawings.js';

export const image = (src) => create('img', { src, alt: '' });

export const thumbnail = (item, kind) =>
  create('span', { className: 'thumb' }, item.image ? image(item.image) : drawing(kind, item.art) || '');
