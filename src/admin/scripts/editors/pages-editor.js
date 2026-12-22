// The tab "Pages and hours": words, photos, opening hours and delivery.
import { byId, create } from '../../../shared/dom.js';
import { whileSaving } from '../busy.js';
import { PAGE_FIELDS } from '../content/page-fields.js';
import { getContent, saveContent } from '../content/store.js';
import { isUploading } from '../content/upload.js';
import { dropEmptyRows, findProblems, markProblems, problemText } from '../form/checks.js';
import { buildForm } from '../form/form.js';
import { showNotice } from '../notice.js';
import { copy } from '../values.js';
import { WAIT_FOR_PICTURE } from './item-editor.js';
import { startDraft } from './open-draft.js';
import { showPreview } from './preview.js';

const host = byId('pages-form');

export const showPagesError = (text) => (host.querySelector('.form-footer .error').textContent = text);

export function openPagesEditor() {
  const open = startDraft('pages', copy(getContent().shop));
  const fields = create('div');

  const drawForm = () =>
    buildForm(fields, PAGE_FIELDS, open.draft, {
      onChange() {
        open.changed = true;
        open.warned = false;
        showPagesError('');
      },
    });

  /** The content with the new texts, or null when something is wrong. */
  function nextContent() {
    if (isUploading()) {
      showPagesError(WAIT_FOR_PICTURE);
      return null;
    }
    if (dropEmptyRows(PAGE_FIELDS, open.draft)) drawForm();
    const problems = findProblems(PAGE_FIELDS, open.draft);
    if (problems.length) {
      showPagesError(problemText(problems));
      markProblems(host, PAGE_FIELDS, problems);
      return null;
    }
    return { ...copy(getContent()), shop: copy(open.draft) };
  }

  function save(event) {
    event.preventDefault();
    const next = nextContent();
    if (!next) return;
    whileSaving(async () => {
      try {
        await saveContent(next);
      } catch (error) {
        showPagesError(error.message);
        return;
      }
      open.changed = false;
      open.warned = false;
      showPagesError('');
      showNotice('The pages are saved');
    });
  }

  function preview() {
    const next = nextContent();
    if (next) showPreview(next, 'home');
  }

  host.replaceChildren(
    fields,
    create(
      'div',
      { className: 'form-footer' },
      create('p', { className: 'error', role: 'alert' }),
      create('button', { type: 'submit', className: 'button primary', textContent: 'Save' }),
      create('button', {
        type: 'button',
        className: 'button',
        textContent: 'Preview',
        on: { click: preview },
      }),
    ),
  );
  host.onsubmit = save;
  drawForm();
}
