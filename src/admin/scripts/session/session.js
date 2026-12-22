// Who is signed in. With a server, the server decides. In the demo, this browser checks
// the test account: that shows how signing in works, but it protects nothing.
import testAccounts from '../../../test-accounts.json';
import { hasServer } from '../../../shared/content.js';
import { callApi } from './api.js';

const DEMO_KEY = 'catnap-admin-demo';
const { email: testEmail, password: testPassword } = testAccounts.admin;

const demo = {
  signedInHere: false, // for browsers that do not allow storage
  isSignedIn() {
    try {
      return this.signedInHere || sessionStorage.getItem(DEMO_KEY) === 'yes';
    } catch {
      return this.signedInHere;
    }
  },
  set(signedIn) {
    this.signedInHere = signedIn;
    try {
      if (signedIn) sessionStorage.setItem(DEMO_KEY, 'yes');
      else sessionStorage.removeItem(DEMO_KEY);
    } catch {
      // Then it lasts until the page is closed.
    }
  },
};

export async function isSignedIn() {
  if (!hasServer) return demo.isSignedIn();
  const me = await callApi('GET', 'me').catch(() => ({}));
  return Boolean(me.signedIn);
}

/** Throws an error with a message when the email or the password is wrong. */
export async function signIn(email, password) {
  if (hasServer) {
    await callApi('POST', 'login', { email, password });
    return;
  }
  if (email.trim().toLowerCase() !== testEmail || password !== testPassword) {
    throw new Error('That email or password is not right.');
  }
  demo.set(true);
}

export async function signOut() {
  if (hasServer) await callApi('POST', 'logout');
  else demo.set(false);
}
