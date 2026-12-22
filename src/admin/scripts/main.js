// Starts the admin page: the login page first, then the lists.
import { byId } from '../../shared/dom.js';
import { hasServer } from '../../shared/content.js';
import { getContent, resetDemo, saveContent } from './content/store.js';
import { startEditor } from './editors/item-editor.js';
import { closeDraft, needsWarning, warnBeforeClosingTab } from './editors/open-draft.js';
import { showPagesError } from './editors/pages-editor.js';
import { showPreview, startPreview } from './editors/preview.js';
import { clearMarksWhileTyping } from './form/checks.js';
import { renderList } from './list.js';
import { hideNotice, showNotice } from './notice.js';
import { hideLoginPage, showLoginPage } from './session/login-page.js';
import { isSignedIn, signOut } from './session/session.js';

function openAdmin() {
  hideLoginPage();
  byId('demo-bar').hidden = hasServer;
  renderList();
}

async function leaveAdmin() {
  if (needsWarning()) {
    showPagesError('Your changes are not saved. Choose “Sign out” once more to drop them.');
    return;
  }
  try {
    await signOut();
  } catch (error) {
    showNotice(error.reason);
    return;
  }
  closeDraft();
  hideNotice();
  showLoginPage(openAdmin);
}

/** "Start again" in the demo: back to the first content, with Undo. */
function startDemoAgain() {
  if (needsWarning()) {
    showPagesError('Your changes are not saved. Choose “Start again” once more to drop them.');
    return;
  }
  const before = getContent();
  const show = () => {
    closeDraft();
    renderList();
  };
  resetDemo();
  show();
  showNotice('The first content is back', { undo: () => saveContent(before), afterUndo: show });
}

async function start() {
  startEditor();
  startPreview();
  clearMarksWhileTyping();
  warnBeforeClosingTab();
  byId('view-shop').addEventListener('click', () => showPreview(getContent(), 'home'));
  byId('sign-out').addEventListener('click', leaveAdmin);
  byId('demo-reset').addEventListener('click', startDemoAgain);

  if (await isSignedIn()) openAdmin();
  else showLoginPage(openAdmin);
}

start();
