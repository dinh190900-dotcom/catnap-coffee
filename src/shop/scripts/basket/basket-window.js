// The basket window. It shows one of four views: empty, items, delivery or done.
import { byId, create, selectAll } from '../../../shared/dom.js';
import { exactMoney, money } from '../../../shared/money.js';
import { findProduct, shop } from '../content.js';
import { openAccount } from '../members/account-window.js';
import { renderJoinSection } from '../members/join-form.js';
import { currentMember } from '../members/members.js';
import { goTo } from '../pages/router.js';
import { productPicture } from '../pictures.js';
import { stepper } from '../stepper.js';
import { setError } from '../validation.js';
import { openWindow } from '../windows/window.js';
import * as basket from './basket.js';
import { unusedVouchers, VOUCHERS } from './vouchers.js';

const VIEWS = {
  empty: { element: 'basket-empty', title: 'Your basket' },
  items: { element: 'basket-full', title: 'Your basket' },
  delivery: { element: 'delivery-form', title: 'Delivery' },
  done: { element: 'order-done', title: 'Thank you' },
};

const dialog = byId('basket');
const scroller = dialog.querySelector('.basket-inner');
let currentView = 'empty';
let cleared = null; // what "Clear all" took out, until something new is in the basket

/** { code, start }: a voucher that does not fit now, and the words before the reason. Or null. */
let refused = null;

// ---------- views ----------

export function showBasket(requested = 'items') {
  currentView = requested === 'items' && !basket.lines().length ? 'empty' : requested;
  for (const [name, { element }] of Object.entries(VIEWS)) byId(element).hidden = name !== currentView;
  if (currentView !== 'empty') cleared = null;

  byId('basket-title').textContent = VIEWS[currentView].title;
  byId('basket-clear').hidden = currentView !== 'items';
  byId('basket-undo').hidden = !cleared;
  byId('basket-empty-text').textContent = cleared
    ? 'All cleared. Only the cat is left.'
    : 'Only a cat in here so far.';

  const notice = basket.currentNotice();
  byId('basket-notice').textContent = notice;
  byId('basket-notice').hidden = !notice;
  if (notice) basket.saveBasket(); // told once, so do not say it again after a reload

  if (!dialog.open) {
    forgetRefused();
    openWindow(dialog);
  }
  scroller.scrollTop = 0;
}

// ---------- contents ----------

function forgetRefused() {
  refused = null;
  setError('voucher-code');
}

/** The reason changes with the basket, such as how much is missing. It goes away when the voucher fits. */
function renderRefused() {
  if (!refused) return;
  const problem = currentMember() && !basket.voucher() && basket.problemNow(refused.code);
  if (problem) setError('voucher-code', refused.start + problem);
  else forgetRefused();
}

function basketLine(line) {
  const product = findProduct(line.productId);
  const picture = productPicture(product, line.options);
  picture.setAttribute('class', 'line-picture');
  picture.setAttribute('viewBox', '20 14 160 220');

  const remove = () => {
    basket.removeLine(line);
    renderBasket();
    showBasket();
    byId('basket-close').focus();
  };
  const changeQuantity = (quantity) => {
    const pressed = document.activeElement.ariaLabel;
    basket.setQuantity(line, quantity);
    renderBasket();
    focusStepper(pressed);
  };

  return create(
    'li',
    {},
    picture,
    create(
      'div',
      {},
      create('b', { textContent: product.name }),
      create('small', { textContent: line.options.join(', ') }),
    ),
    create('span', { className: 'line-price', textContent: money(basket.lineTotal(line)) }),
    create(
      'div',
      { className: 'line-controls' },
      stepper({
        value: line.quantity,
        max: basket.mostFor(line),
        label: [product.name, ...line.options].join(', '),
        onChange: changeQuantity,
      }),
      create('button', {
        type: 'button',
        className: 'text-button',
        textContent: 'Remove',
        ariaLabel: `Remove ${product.name}`,
        on: { click: remove },
      }),
    ),
  );
}

/** The list is drawn again after each press, so the focus goes back to the same button. */
function focusStepper(label) {
  const pressed = selectAll('#basket-lines .stepper button').find((button) => button.ariaLabel === label);
  if (!pressed) byId('basket-close').focus();
  else if (!pressed.disabled) pressed.focus();
  else pressed.parentNode.querySelector('button:not(:disabled)').focus();
}

function voucherChip(code) {
  return create(
    'button',
    {
      type: 'button',
      'aria-pressed': String(code === basket.voucher()),
      data: { code },
      on: {
        click: () => {
          tryVoucher(code);
          document.querySelector(`#voucher-list [data-code="${code}"]`)?.focus();
        },
      },
    },
    create('b', { textContent: code }),
    create('span', { textContent: VOUCHERS[code].description }),
  );
}

function renderTotals() {
  const { items, discount, delivery, total } = basket.totals();
  const whole = [items, discount, delivery, total].every(Number.isInteger);
  const show = whole ? money : exactMoney; // one style for the whole column
  const code = basket.voucher();

  byId('sum-items').textContent = show(items);
  byId('sum-delivery').textContent = delivery ? show(delivery) : 'Free';
  byId('sum-total').textContent = show(total);
  byId('delivery-total').textContent = show(total);
  byId('sum-voucher').hidden = !code;
  byId('sum-voucher-code').textContent = code;
  byId('sum-discount').textContent = VOUCHERS[code]?.freeDelivery ? 'Free delivery' : `−${show(discount)}`;
  byId('free-delivery-hint').textContent =
    delivery && shop.freeFrom ? `Add ${money(shop.freeFrom - items)} more for free delivery.` : '';
}

function renderVouchers() {
  const member = currentMember();
  byId('voucher-guest').hidden = Boolean(member);
  byId('voucher-form').hidden = !member;
  byId('voucher-list').replaceChildren(...(member ? unusedVouchers().map(voucherChip) : []));
}

function renderButton() {
  const count = basket.itemCount();
  byId('basket-count').hidden = !count;
  byId('basket-count').textContent = count;
  byId('basket-button').ariaLabel = count
    ? `Open the basket, ${count} ${count > 1 ? 'items' : 'item'}`
    : 'Open the basket, empty';
}

/** `save: false` is for changes from another tab, which has saved them already. */
export function renderBasket({ save = true } = {}) {
  const hadVoucher = Boolean(basket.voucher());
  const dropped = basket.dropUnfitVoucher();
  const start = `${dropped} was taken off. `;
  if (dropped && dialog.open) refused = { code: dropped, start };
  else if (dropped) basket.addNotice(start + basket.problemNow(dropped));
  // With the window closed, it is saved when the customer has read the notice.
  if (hadVoucher && !basket.voucher() && save && dialog.open) basket.saveBasket();
  renderRefused();

  byId('basket-lines').replaceChildren(...basket.lines().map(basketLine));
  renderTotals();
  renderVouchers();
  renderButton();
  renderJoinSection();
}

// ---------- actions ----------

function tryVoucher(code) {
  const problem = basket.applyVoucher(code);
  if (problem) {
    refused = { code: code.trim().toUpperCase(), start: '' };
    setError('voucher-code', problem);
    return;
  }
  forgetRefused();
  byId('voucher-code').value = '';
  renderBasket();
}

function clearAll() {
  cleared = basket.emptyBasket();
  renderBasket();
  showBasket();
  byId('basket-undo').focus();
}

function putEverythingBack() {
  basket.restoreBasket(cleared);
  renderBasket();
  showBasket();
  byId('basket-clear').focus();
}

/** Another tab changed the basket or the member. Keep this tab's place and focus. */
export function refreshFromOtherTab() {
  const focused = document.activeElement;
  const label = byId('basket-lines').contains(focused) && focused.ariaLabel;
  const position = scroller.scrollTop;
  renderBasket({ save: false });
  const emptied = !basket.lines().length;
  if (dialog.open && currentView !== 'done' && (currentView !== 'delivery' || emptied)) showBasket();
  scroller.scrollTop = position;
  if (!label) return;
  const same = selectAll('#basket-lines button').find(
    (button) => button.ariaLabel === label && !button.disabled,
  );
  (same || byId('basket-close')).focus();
}

function closeAndShop() {
  dialog.close();
  goTo('store');
}

export function startBasketWindow() {
  basket.reloadBasket();
  const onClick = (id, action) => byId(id).addEventListener('click', action);

  onClick('basket-button', () => {
    renderBasket(); // a voucher may have ended since the page was opened
    showBasket();
  });
  onClick('basket-close', () => dialog.close());
  onClick('basket-clear', clearAll);
  onClick('basket-undo', putEverythingBack);
  onClick('basket-shop', closeAndShop);
  onClick('order-close', closeAndShop);
  onClick('voucher-remove', () => {
    basket.removeVoucher();
    renderBasket();
    byId('voucher-code').focus();
  });
  onClick('voucher-sign-in', () => {
    dialog.close();
    openAccount({ thenBasket: true });
  });

  byId('voucher-code').addEventListener('input', forgetRefused);
  byId('voucher-form').addEventListener('submit', (event) => {
    event.preventDefault();
    tryVoucher(byId('voucher-code').value);
  });

  dialog.addEventListener('close', basket.clearNotice);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dialog.close();
  });
}
