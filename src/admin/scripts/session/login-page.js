// The page where the owner signs in.
import testAccounts from '../../../test-accounts.json';
import { byId } from '../../../shared/dom.js';
import { allowsTestAccounts, hasServer } from '../../../shared/content.js';
import { signIn } from './session.js';

const email = byId('login-email');
const password = byId('login-password');
const error = byId('login-error');

function problem() {
  if (!email.value.trim()) return { text: 'Type your email.', field: email };
  if (!password.value) return { text: 'Type your password.', field: password };
  return null;
}

async function submit(event, onSignedIn) {
  event.preventDefault();
  const missing = problem();
  error.textContent = missing?.text || '';
  if (missing) {
    missing.field.focus();
    return;
  }
  try {
    await signIn(email.value, password.value);
  } catch (failure) {
    error.textContent = failure.reason || failure.message;
    password.select();
    return;
  }
  if (hasServer)
    window.location.reload(); // to get the newest content
  else onSignedIn();
}

export function showLoginPage(onSignedIn) {
  byId('app').hidden = true;
  byId('login').hidden = false;
  byId('test-account').hidden = !allowsTestAccounts;
  password.value = '';
  byId('login-form').onsubmit = (event) => submit(event, onSignedIn);
  byId('use-test-account').onclick = () => {
    email.value = testAccounts.admin.email;
    password.value = testAccounts.admin.password;
    error.textContent = '';
    byId('login-form').querySelector('.primary').focus();
  };
  email.focus();
}

export function hideLoginPage() {
  byId('login').hidden = true;
  byId('app').hidden = false;
}
