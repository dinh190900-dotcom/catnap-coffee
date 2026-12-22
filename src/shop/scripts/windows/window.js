// Windows that open over the page. The Back button closes the open window first.
import { selectAll } from '../../../shared/dom.js';

let closingStep = false;

const openWindowExists = () => Boolean(document.querySelector('dialog[open]'));

/** True when the current step in the browser's history belongs to an open window. */
export const isWindowStep = () => Boolean(window.history.state?.window);

/** True while the browser is still stepping back after a window closed. */
export const isClosingWindow = () => closingStep;

function addWindowStep() {
  try {
    window.history.pushState({ window: true }, '');
  } catch {
    // Some frames do not allow this. The window still opens, without the Back button.
  }
}

export function openWindow(dialog) {
  if (!isWindowStep()) addWindowStep();
  dialog.showModal();
}

export const closeAllWindows = () => selectAll('dialog[open]').forEach((dialog) => dialog.close());

function removeWindowStep() {
  if (openWindowExists() || !isWindowStep()) return;
  closingStep = true;
  window.history.back();
  setTimeout(() => (closingStep = false), 600); // in case the browser never answers
}

function afterHistoryStep() {
  if (closingStep) {
    closingStep = false;
    if (openWindowExists()) addWindowStep(); // another window opened in the meantime
  } else if (!isWindowStep()) {
    closeAllWindows();
  }
}

export function closeOnOutsideClick(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const inside =
      event.clientX >= box.left &&
      event.clientX <= box.right &&
      event.clientY >= box.top &&
      event.clientY <= box.bottom;
    if (!inside) dialog.close();
  });
}

export function startWindows() {
  try {
    window.history.scrollRestoration = 'manual';
  } catch {
    // Not allowed in some frames.
  }
  window.addEventListener('popstate', afterHistoryStep);
  for (const dialog of selectAll('dialog')) dialog.addEventListener('close', removeWindowStep);
  // After a reload, the window is closed but its step is still there. Take it away once the page is ready.
  window.addEventListener('load', () => setTimeout(removeWindowStep));
}
