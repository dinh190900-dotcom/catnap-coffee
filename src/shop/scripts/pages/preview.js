// In the owner's preview, the page opens at the thing being edited.
import { previewItemId } from '../content.js';

export function showPreviewedItem() {
  if (!previewItemId) return;
  const id = CSS.escape(previewItemId);
  document.fonts.ready.then(() => {
    document
      .querySelector(
        `.view:not([hidden]) :is([data-dish="${id}"], [data-product="${id}"], [data-cat="${id}"])`,
      )
      ?.scrollIntoView({ block: 'center', behavior: 'instant' });
  });
}
