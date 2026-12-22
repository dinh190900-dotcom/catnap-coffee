// While something is being saved, nothing can be typed or pressed, so nothing gets lost.
import { byId, selectAll } from '../../shared/dom.js';

let saving = false;

export const isSaving = () => saving;

/** Runs the work once. A second press while it runs does nothing and returns undefined. */
export async function whileSaving(work) {
  if (saving) return undefined;
  const focused = document.activeElement;
  const buttons = [byId('editor-save'), ...selectAll('#pages-form .primary')];
  const setSaving = (value) => {
    saving = value;
    byId('app').inert = value;
    byId('editor').inert = value;
    for (const button of buttons) button.textContent = value ? 'Saving…' : 'Save';
  };

  setSaving(true);
  try {
    return await work();
  } finally {
    setSaving(false);
    if (focused?.isConnected) focused.focus();
  }
}
