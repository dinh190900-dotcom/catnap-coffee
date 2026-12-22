// The short message at the top, sometimes with Undo.
import { byId } from '../../shared/dom.js';
import { whileSaving } from './busy.js';

const SHORT = 4_000;

const box = byId('notice');
const [message, undoButton, closeButton] = box.children;
let timer;

export function hideNotice() {
  clearTimeout(timer);
  box.hidden = true;
}

closeButton.addEventListener('click', hideNotice);

/** With `undo`, it stays until it is closed or something else is saved. `undo` does the work and may return
 * a message, and `afterUndo` shows the result. A failed undo can be tried again. */
export function showNotice(text, { undo, afterUndo } = {}) {
  clearTimeout(timer);
  message.textContent = text;
  undoButton.hidden = !undo;
  closeButton.hidden = !undo;
  undoButton.onclick = () =>
    whileSaving(async () => {
      clearTimeout(timer);
      let result;
      try {
        result = await undo();
      } catch (error) {
        showNotice(`${error.reason || error.message} Try Undo again.`, { undo, afterUndo });
        afterUndo(); // it may have read newer content
        return;
      }
      showNotice(result || 'It is back');
      afterUndo();
    });
  box.hidden = false;
  if (!undo) timer = setTimeout(hideNotice, SHORT);
}

export const focusUndo = () => undoButton.focus();
