// Name, address and phone. This practice shop checks them, but sends nothing.
import { byId } from '../../../shared/dom.js';
import { currentMember, markVoucherUsed } from '../members/members.js';
import { createValidator } from '../validation.js';
import { lines, takeOutOrdered, voucher } from './basket.js';
import { renderBasket, showBasket } from './basket-window.js';

const PHONE_CHARACTERS = /^[+(\d][\d\s().-]*$/;

const TWO_LETTERS = /\p{L}{2}/u; // of any language, such as Lê Lợi

function addressProblem(address) {
  if (!address) return 'Tell us where to bring it.';
  const complete = /\d/.test(address) && TWO_LETTERS.test(address.normalize('NFC'));
  return complete ? '' : 'Add the house number and the street.';
}

function phoneProblem(phone) {
  if (!phone) return 'The driver needs a number to call.';
  const digits = phone.replace(/\D/g, '').length;
  const possible = PHONE_CHARACTERS.test(phone) && digits >= 8 && digits <= 15;
  return possible ? '' : 'Check the number. Use 8 to 15 digits.';
}

const form = byId('delivery-form');

const validator = createValidator({
  'delivery-name': (name) => (name ? '' : 'Tell us who it is for.'),
  'delivery-address': addressProblem,
  'delivery-phone': phoneProblem,
});

export function clearDeliveryForm() {
  form.reset();
  validator.clear();
}

function openForm() {
  showBasket('delivery');
  const name = byId('delivery-name');
  if (!name.value) name.value = currentMember()?.name || '';
  name.focus();
}

function placeOrder(event) {
  event.preventDefault();
  if (!lines().length) {
    showBasket(); // it was emptied in another tab
    return;
  }
  if (!validator.check()) return;
  const chosen = voucher();
  renderBasket();
  if (chosen && !voucher()) {
    showBasket(); // it ended while the page was open, so the total is different
    return;
  }

  const name = byId('delivery-name').value.trim();
  const address = byId('delivery-address').value.trim();
  const phone = byId('delivery-phone').value.trim();
  const total = byId('sum-total').textContent;
  byId('order-thanks').textContent =
    `${name}, your order comes to ${total}. In a real shop, we would bring it to ${address} tomorrow, and call ${phone} on the way.`;

  if (chosen) markVoucherUsed(chosen);
  takeOutOrdered();
  renderBasket();
  form.reset();
  showBasket('done');
  byId('order-close').focus();
}

export function startDeliveryForm() {
  byId('basket-continue').addEventListener('click', openForm);
  byId('delivery-back').addEventListener('click', () => {
    showBasket();
    byId('basket-continue').focus();
  });
  form.addEventListener('submit', placeOrder);
}
