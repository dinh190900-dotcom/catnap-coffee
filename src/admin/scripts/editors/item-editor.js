// The window for adding, changing and deleting one dish, product or cat.
import { byId } from '../../../shared/dom.js';
import { seasonNow } from '../../../shared/season.js';
import { isSaving, whileSaving } from '../busy.js';
import { KINDS, SEASON_SECTIONS } from '../content/kinds.js';
import { changeLatest, getContent, saveContent } from '../content/store.js';
import { isUploading } from '../content/upload.js';
import { dropEmptyRows, findProblems, markProblems, problemText } from '../form/checks.js';
import { buildForm } from '../form/form.js';
import { focusItem, forgetSearch, renderList } from '../list.js';
import { focusUndo, showNotice } from '../notice.js';
import { copy } from '../values.js';
import { priceQuestion, tooManyLoved, withDraft, withItemAt, withoutItem } from './item-changes.js';
import { closeDraft, needsWarning, openDraft, startDraft } from './open-draft.js';
import { showPreview } from './preview.js';

export const WAIT_FOR_PICTURE = 'The picture is still being added. Try again in a moment.';
const DOUBLE_TAP = 600;

const dialog = byId('editor');
const form = byId('editor-form');
const cancelButton = byId('editor-cancel');
const deleteButton = byId('editor-delete');
const saveButton = byId('editor-save');
let askedToDelete = false;
let askedAboutPrice = false;

const showError = (text) => (byId('editor-error').textContent = text);

/** Takes back the questions, such as "Leave without saving" and "Yes, delete it". */
function resetButtons() {
  showError('');
  cancelButton.textContent = 'Cancel';
  deleteButton.textContent = 'Delete';
  saveButton.textContent = 'Save';
  askedToDelete = false;
  askedAboutPrice = false;
}

function drawForm() {
  const open = openDraft();
  buildForm(form, KINDS[open.tab].fields, open.draft, {
    kind: open.tab,
    onChange() {
      if (openDraft() !== open) return; // a picture arrived after the window was closed
      open.changed = true;
      open.warned = false;
      resetButtons();
    },
  });
}

/** Without an id, it opens an empty form for something new. */
export function openEditor(tab, id) {
  const kind = KINDS[tab];
  const item = getContent()[tab].find((other) => other.id === id);
  startDraft(tab, item ? copy(item) : kind.blank(), { id });
  byId('editor-title').textContent = item ? item.name : `Add a ${kind.one}`;
  deleteButton.hidden = !item;
  resetButtons();
  drawForm();
  dialog.showModal();
  form.scrollTop = 0;
  byId('editor-title').focus();
}

function closeEditor(focusId) {
  closeDraft();
  dialog.close();
  renderList();
  if (focusId) focusItem(focusId);
}

function leave() {
  if (isSaving()) return;
  if (needsWarning()) {
    showError('Your changes are not saved.');
    cancelButton.textContent = 'Leave without saving';
    return;
  }
  closeEditor(openDraft().id);
}

/** Checks the draft and shows what is wrong. Returns true when it can be saved. */
function draftIsRight() {
  if (isUploading()) {
    showError(WAIT_FOR_PICTURE);
    return false;
  }
  const open = openDraft();
  const { fields } = KINDS[open.tab];
  if (dropEmptyRows(fields, open.draft)) {
    const position = form.scrollTop;
    drawForm();
    form.scrollTop = position;
  }
  const problems = findProblems(fields, open.draft);
  if (problems.length) {
    showError(problemText(problems));
    markProblems(form, fields, problems);
    return false;
  }
  const lovedProblem = tooManyLoved(getContent(), open);
  if (lovedProblem) showError(lovedProblem);
  return !lovedProblem;
}

/** Saves and returns true, or shows why it did not work. */
const trySaving = (next) =>
  whileSaving(async () => {
    try {
      await saveContent(next);
      return true;
    } catch (error) {
      showError(error.message);
      return false;
    }
  });

/** The button now answers a question. It waits a moment, so a double tap is not taken as the answer. */
function askWith(button, answer) {
  button.textContent = answer;
  button.disabled = true;
  setTimeout(() => {
    button.disabled = false;
    if (document.activeElement === document.body) button.focus();
  }, DOUBLE_TAP);
}

async function save() {
  if (saveButton.disabled || !draftIsRight()) return;
  const open = openDraft();
  const question = priceQuestion(
    getContent()[open.tab].find((item) => item.id === open.id),
    open.draft,
  );
  if (question && !askedAboutPrice) {
    showError(question);
    askedAboutPrice = true;
    askWith(saveButton, 'Yes, save it');
    return;
  }
  const { next, id } = withDraft(getContent(), open);
  if (!(await trySaving(next))) return;
  if (!open.id) forgetSearch(); // a search could hide the new item
  closeEditor(id);
  showNotice(`${open.draft.name} is saved`);
}

/** The preview shows the item even when it is hidden or out of season. */
function preview() {
  if (!draftIsRight()) return;
  const open = openDraft();
  const { next, id } = withDraft(getContent(), open);
  const item = next[open.tab].find((other) => other.id === id);
  if (item.show === false) item.show = true;
  const isOtherSeason =
    item.section in SEASON_SECTIONS && item.section !== seasonNow(next.shop.season).season;
  if (isOtherSeason) next.shop.season = item.section;
  showPreview({ ...next, at: id }, KINDS[open.tab].page);
}

function askToDelete(item) {
  const canHide = item.show !== undefined;
  const advice = ' To take it off the shop for a while, untick “Show in the shop” instead.';
  showError(`Delete ${item.name}?${canHide ? advice : ''}`);
  askedToDelete = true;
  askWith(deleteButton, 'Yes, delete it');
}

async function deleteItem() {
  if (isUploading()) {
    showError(WAIT_FOR_PICTURE);
    return;
  }
  const { tab, id } = openDraft();
  const items = getContent()[tab];
  const item = items.find((other) => other.id === id);
  if (items.length === 1) {
    showError('Keep at least one. You can edit this one instead.');
    return;
  }
  if (!askedToDelete) {
    askToDelete(item);
    return;
  }

  const index = items.indexOf(item);
  if (!(await trySaving(withoutItem(getContent(), tab, id)))) return;
  closeEditor();
  showNotice(`${item.name} is deleted`, {
    async undo() {
      await changeLatest((latest) => withItemAt(latest, tab, item, index));
      const back = getContent()[tab].find((other) => other.id === id);
      return item.loved && !back.loved ? 'It is back, but “Most loved” is full now' : '';
    },
    afterUndo: renderList,
  });
  focusUndo();
}

export function startEditor() {
  saveButton.addEventListener('click', save);
  byId('editor-preview').addEventListener('click', preview);
  cancelButton.addEventListener('click', leave);
  deleteButton.addEventListener('click', deleteItem);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    save();
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    leave();
  });
  // Some browsers close a window on a second Esc, whatever the page says.
  // Then it opens again with everything still in it.
  dialog.addEventListener('close', () => {
    if (openDraft() && openDraft().tab !== 'pages' && !dialog.open) dialog.showModal();
  });
}
