// The short message at the top, sometimes with Undo.
import { byId } from '../../shared/dom.js';
import { whileSaving } from './busy.js';

const SHORT = 4_000;
const LONG = 15_000; // time to reach Undo

const box = byId('notice');
const [message, undoButton] = box.children;
let timer;

/** `undo` does the work, and `afterUndo` shows the result. A failed undo can be tried again. */
export function showNotice(text, { undo, afterUndo } = {}) {
  clearTimeout(timer);
  message.textContent = text;
  undoButton.hidden = !undo;
  undoButton.onclick = () =>
    whileSaving(async () => {
      clearTimeout(timer);
      try {
        await undo();
      } catch (error) {
        showNotice(`${error.reason || error.message} Try Undo again.`, { undo, afterUndo });
        return;
      }
      showNotice('It is back');
      afterUndo();
    });
  box.hidden = false;
  timer = setTimeout(() => (box.hidden = true), undo ? LONG : SHORT);
}

export const focusUndo = () => undoButton.focus();
