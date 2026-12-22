// The words, prices and pictures of the shop, as the page received them.
import { byId } from './dom.js';
import { readStored } from './storage.js';

/** Where the admin demo keeps its changes when there is no server. */
export const DEMO_CONTENT_KEY = 'catnap-content';

/** The admin page gives a draft to the preview through the name of the frame. */
export const PREVIEW_PREFIX = 'catnap-preview:';

const element = byId('content');

/** True when a server filled in the page. False when the file was opened on its own. */
export const hasServer = element.dataset.source === 'server';

/** True when the test accounts work: in the demo, or when the server runs with --demo. */
export const allowsTestAccounts = !hasServer || element.dataset.testAccounts === 'true';

export const pageContent = JSON.parse(element.textContent);

/** The demo's saved changes, or null. */
export function readDemoContent() {
  const saved = readStored(DEMO_CONTENT_KEY);
  const complete = saved && saved.v === 1 && saved.shop && saved.menu && saved.goods && saved.cats;
  return complete ? saved : null;
}
