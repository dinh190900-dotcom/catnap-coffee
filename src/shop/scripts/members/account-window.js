// The window behind "Sign in": a sign-in form for guests, the card and vouchers for members.
import testAccounts from '../../../test-accounts.json';
import { byId, create } from '../../../shared/dom.js';
import { showBasket } from '../basket/basket-window.js';
import { currentVouchers, VOUCHERS } from '../basket/vouchers.js';
import { goTo } from '../pages/router.js';
import { emailProblem, setError } from '../validation.js';
import { closeOnOutsideClick, openWindow } from '../windows/window.js';
import { copyOfCard } from './member-card.js';
import { currentMember, isMember, tidyEmail } from './members.js';
import { enterAs, leave } from './session.js';

const dialog = byId('account');
let returnToBasket = false;

const close = () => dialog.close();

function voucherRow(code, member) {
  const used = member.usedVouchers.includes(code);
  return create(
    'li',
    { className: used ? 'used' : '' },
    create('b', { textContent: code }),
    create('span', { textContent: used ? 'Used' : VOUCHERS[code].description }),
  );
}

export function openAccount({ email = '', thenBasket = false } = {}) {
  returnToBasket = thenBasket;
  const member = currentMember();
  byId('account-title').textContent = member ? `Hello, ${member.name}` : 'Come on in';
  byId('account-guest').hidden = Boolean(member);
  byId('account-member').hidden = !member;
  byId('sign-in-email').value = email;
  setError('sign-in-email');
  if (member) {
    byId('account-card').replaceChildren(copyOfCard());
    byId('account-vouchers').replaceChildren(...currentVouchers().map((code) => voucherRow(code, member)));
  }
  openWindow(dialog);
  byId(member ? 'account-close' : 'sign-in-email').focus();
}

function signInProblem(email) {
  if (!email) return 'Type the email you joined with.';
  if (emailProblem(email)) return emailProblem(email);
  return isMember(email) ? '' : 'No card has this email yet. You can join for free below.';
}

function submitSignIn(event) {
  event.preventDefault();
  const email = tidyEmail(byId('sign-in-email').value);
  const problem = signInProblem(email);
  setError('sign-in-email', problem);
  if (problem) {
    byId('sign-in-email').focus();
    return;
  }
  enterAs(email);
  finish();
}

function finish() {
  close();
  if (returnToBasket) {
    showBasket();
    return;
  }
  // The button that opened this window may be gone, such as "Sign in instead".
  const focused = document.activeElement;
  if (focused === document.body || !focused.offsetParent) {
    document.querySelector('.view:not([hidden]) .account-button').focus();
  }
}

function goToJoinForm() {
  const email = tidyEmail(byId('sign-in-email').value);
  if (email && !emailProblem(email) && !isMember(email)) byId('join-email').value = email;
  close();
  goTo('about');
  setTimeout(() => {
    byId('join-name').scrollIntoView({ block: 'center', behavior: 'instant' });
    byId('join-name').focus({ preventScroll: true });
  }, 80);
}

export const closeAccount = close;

export function startAccountWindow() {
  for (const button of document.querySelectorAll('.account-button')) {
    button.addEventListener('click', () => openAccount());
  }
  closeOnOutsideClick(dialog);
  byId('account-close').addEventListener('click', close);
  byId('sign-in-form').addEventListener('submit', submitSignIn);
  byId('sign-in-test').addEventListener('click', () => {
    byId('sign-in-email').value = testAccounts.member.email;
    setError('sign-in-email');
    byId('sign-in-email').focus();
  });
  byId('guest-button').addEventListener('click', finish);
  byId('account-join').addEventListener('click', goToJoinForm);
  byId('sign-out').addEventListener('click', () => {
    leave();
    close();
  });
}
