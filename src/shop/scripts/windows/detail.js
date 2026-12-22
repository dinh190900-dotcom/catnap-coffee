// The window with a picture on one side and words on the other: for a dish, a product or a cat.
import { byId, create } from '../../../shared/dom.js';
import { closeOnOutsideClick, openWindow } from './window.js';

/** Leaves space around a drawing that has no labels. */
export const ROOMY_VIEW = '-30 6 260 232';

export const closeDetail = () => byId('detail').close();

export function openDetail({ name, text, note, picture, body, className = '' }) {
  const dialog = byId('detail');
  dialog.className = className;
  byId('detail-name').textContent = name;
  byId('detail-text').textContent = text;
  byId('detail-price').textContent = note;
  byId('detail-picture').replaceChildren(picture);
  byId('detail-body').replaceChildren(...body);
  openWindow(dialog);
  dialog.querySelector('.detail-layout').scrollTop = 0;
}

/** Rows of [label, text]. A row without a label takes the full width. */
export const factList = (rows) =>
  create(
    'ul',
    { className: 'facts' },
    ...rows.map(([label, text]) =>
      label
        ? create('li', {}, create('span', { textContent: label }), create('span', { textContent: text }))
        : create('li', { className: 'plain', textContent: text }),
    ),
  );

export const textList = (tag, className, texts) =>
  create(tag, { className }, ...texts.map((text) => create('li', { textContent: text })));

export function startDetail() {
  byId('detail-close').addEventListener('click', closeDetail);
  closeOnOutsideClick(byId('detail'));
}
