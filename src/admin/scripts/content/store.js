// The shop's content, and how it is saved: on the server, or in this browser for the demo.
import { DEMO_CONTENT_KEY, hasServer, pageContent, readDemoContent } from '../../../shared/content.js';
import { callApi } from '../session/api.js';
import { withSignIn } from '../session/sign-in-again.js';
import { copy } from '../values.js';

let content = (!hasServer && readDemoContent()) || copy(pageContent);

/** Do not change what this returns. Change a copy and save that. */
export const getContent = () => content;

function saveInBrowser(next) {
  next.rev = (next.rev || 1) + 1;
  try {
    localStorage.setItem(DEMO_CONTENT_KEY, JSON.stringify(next));
  } catch (error) {
    if (error.name === 'QuotaExceededError') {
      throw new Error('This demo has no more room for pictures. Remove one first.');
    }
    // Storage is switched off: the change lasts until the page is closed.
  }
  return next;
}

export async function saveContent(next) {
  content = hasServer ? await withSignIn(() => callApi('PUT', 'content', next)) : saveInBrowser(next);
}

/**
 * Makes one change and saves it. When someone else saved first, or this copy does not fit any more, the change is made to their version,
 * so neither piece of work is lost. Only for changes that fit any version, such as Undo.
 */
export async function changeLatest(change) {
  try {
    await saveContent(change(content));
  } catch (error) {
    if (error.status !== 409 && error.status !== 400) throw error;
    content = await callApi('GET', 'content');
    await saveContent(change(content));
  }
}

/** Puts the demo back to its first content. */
export function resetDemo() {
  try {
    localStorage.removeItem(DEMO_CONTENT_KEY);
  } catch {
    // Nothing was stored.
  }
  content = copy(pageContent);
}
