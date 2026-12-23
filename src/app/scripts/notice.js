// A short message at the bottom, with one thing to do, such as Undo.
import { byId } from '../../shared/dom.js';
import { html } from './html.js';

const SECONDS = 7;
let timer;
let onAction = null;

export function hideNotice() {
  clearTimeout(timer);
  if (byId('notice').contains(document.activeElement)) byId('screen').focus({ preventScroll: true });
  byId('notice').innerHTML = '';
  onAction = null;
}

/** `stays` keeps it until something else happens: for Undo after a loss. */
export function showNotice(text, { action = '', run = null, stays = false } = {}) {
  clearTimeout(timer);
  onAction = run;
  byId('notice').innerHTML = html`
    <p>${text}</p>
    ${action && html`<button type="button" data-do="notice-action">${action}</button>`}
    ${stays && html`<button type="button" data-do="notice-close" aria-label="Close">×</button>`}
  `;
  if (!stays) timer = setTimeout(hideNotice, SECONDS * 1000);
}

export const actions = {
  'notice-action'() {
    const run = onAction;
    hideNotice();
    run?.();
  },
  'notice-close': hideNotice,
};
