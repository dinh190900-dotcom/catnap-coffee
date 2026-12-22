// The draft that is open now: one item, or the form for the pages. Only one can be open.

/** { tab, id, draft, changed, warned } or null. `id` is null for a new item. */
let open = null;

export const openDraft = () => open;
export const closeDraft = () => (open = null);

export function startDraft(tab, draft, { id = null } = {}) {
  open = { tab, id, draft, changed: false, warned: false };
  return open;
}

/**
 * Asks once before changes are dropped: the first call returns true and remembers the warning,
 * and the second one lets the person go.
 */
export function needsWarning() {
  if (!open?.changed || open.warned) return false;
  open.warned = true;
  return true;
}

export function warnBeforeClosingTab() {
  window.addEventListener('beforeunload', (event) => {
    if (open?.changed) event.preventDefault();
  });
}
