// The admin page shows a draft in the real shop. It gives the draft to the frame through its name.

export const PREVIEW_PREFIX = 'catnap-preview:';

/** Only our own admin page may do this, or another site could show the shop with false prices. */
function openedByOurAdmin() {
  if (window.parent === window) return false;
  if (window.location.protocol === 'file:') return true; // no website can show a file in a frame
  try {
    return window.parent.location.origin === window.location.origin;
  } catch {
    return false; // a page of another site
  }
}

function readPreview() {
  if (!window.name.startsWith(PREVIEW_PREFIX) || !openedByOurAdmin()) return null;
  try {
    return JSON.parse(window.name.slice(PREVIEW_PREFIX.length));
  } catch {
    return null;
  }
}

/** The draft to show, or null when this is not a preview. */
export const previewContent = readPreview();
