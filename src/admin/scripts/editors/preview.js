// Shows the real shop in a frame, with the draft in place of the saved content.
import { PREVIEW_PREFIX } from '../../../shared/content.js';
import { byId, create } from '../../../shared/dom.js';

const SHOP_PAGE = 'index.html';

const dialog = byId('preview');
const phoneButton = byId('preview-phone');
const isPhoneSize = () => phoneButton.ariaPressed === 'true';

export function showPreview(content, page) {
  const frame = create('iframe', {
    title: 'The shop',
    name: PREVIEW_PREFIX + JSON.stringify(content),
    src: `${SHOP_PAGE}#${page}`,
    className: isPhoneSize() ? 'phone' : '',
  });
  byId('preview-frame').replaceChildren(frame);
  dialog.showModal();
}

export function startPreview() {
  byId('preview-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => byId('preview-frame').replaceChildren());
  phoneButton.addEventListener('click', () => {
    phoneButton.ariaPressed = String(!isPhoneSize());
    byId('preview-frame').firstChild?.classList.toggle('phone', isPhoneSize());
  });
}
