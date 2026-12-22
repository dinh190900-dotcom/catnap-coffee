// What changes on the page when someone signs in or out.
import { removeVoucher } from '../basket/basket.js';
import { clearDeliveryForm } from '../basket/delivery-form.js';
import { renderBasket } from '../basket/basket-window.js';
import { clearJoinForm, renderJoinSection } from './join-form.js';
import { renderAccountButtons, renderCard } from './member-card.js';
import { signedInEmail, signIn, signOut } from './members.js';

export function renderMember() {
  renderAccountButtons();
  renderJoinSection();
  renderCard();
}

/** The next person at this computer must not see the last one's name and address. */
export function forgetTypedDetails() {
  clearDeliveryForm();
  clearJoinForm();
}

export function enterAs(email) {
  const previous = signedInEmail();
  if (previous && previous !== email) forgetTypedDetails();
  signIn(email);
  renderMember();
  renderBasket();
}

export function leave() {
  forgetTypedDetails();
  removeVoucher();
  signOut();
  renderMember();
  renderBasket();
}
