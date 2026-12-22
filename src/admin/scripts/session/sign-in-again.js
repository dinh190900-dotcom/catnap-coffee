// When the sign-in runs out during work, a small window asks again and then the work goes on.
import { byId } from '../../../shared/dom.js';
import { signedOutError } from './api.js';
import { signIn } from './session.js';

const dialog = byId('relogin');
const error = byId('relogin-error');
let waiting = null;

function ask() {
  return new Promise((resolve, reject) => {
    byId('relogin-password').value = '';
    error.textContent = '';
    dialog.showModal();
    byId(byId('relogin-email').value ? 'relogin-password' : 'relogin-email').focus();

    byId('relogin-form').onsubmit = async (event) => {
      event.preventDefault();
      try {
        await signIn(byId('relogin-email').value, byId('relogin-password').value);
      } catch (failure) {
        error.textContent = failure.message;
        return;
      }
      dialog.onclose = null;
      dialog.close();
      resolve();
    };
    byId('relogin-cancel').onclick = () => dialog.close();
    dialog.onclose = () => reject(signedOutError());
  });
}

/** Several pictures can need it at the same time, so all of them share one window. */
function signInAgain() {
  waiting ||= ask().finally(() => (waiting = null));
  return waiting;
}

/** Does the work. If the sign-in has run out, asks for it and does the work again. */
export async function withSignIn(work) {
  try {
    return await work();
  } catch (failure) {
    if (failure.status !== 401) throw failure;
    await signInAgain();
    return withSignIn(work);
  }
}
