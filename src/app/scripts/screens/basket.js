// The basket: where it goes, what is in it, one voucher, and the sum.
import { shop } from '../../../shop/scripts/content.js';
import { exactMoney, money } from '../../../shared/money.js';
import rules from '../../rules.json';
import { art, faceArt, icon, itemArt } from '../art.js';
import { cats } from '../cats.js';
import { clockTime, now, whenText } from '../clock.js';
import {
  addToBasket,
  basketLines,
  basketSums,
  cheaperWith,
  chosenVoucherWaits,
  countItems,
  kitchen,
  madeAt,
  linesLeftHere,
  usableVouchers,
  vouchersForBasket,
  voucherInUse,
} from '../data/basket.js';
import { choiceText, findItem } from '../data/catalog.js';
import { orderProblem, placeOrder } from '../data/orders.js';
import { change, clearBasket, isGuest, me, myCard, myLevel } from '../data/people.js';
import { html } from '../html.js';
import { back, go, openSheet, render } from '../navigation.js';
import { hideNotice, showNotice } from '../notice.js';
import { collectTimes, startOfDay } from '../rules/days.js';
import { freeDeliveryFrom, largeIsFree } from '../rules/levels.js';
import { backBar, untilText, voucherTitle } from './parts.js';
import { comeBackTo } from './welcome.js';

/** The tables on the plan, in the units of the drawing (358 × 236). */
const PLAN = { width: 358, height: 236 };
const TABLES = [
  [52, 96],
  [118, 96],
  [184, 96],
  [250, 96],
  [151, 150],
  [217, 150],
  [283, 150],
  [184, 204],
  [250, 204],
];

const PROBLEMS = {
  table: 'Tap your table first.',
  street: 'Where should we bring it?',
  number: 'Add the house number.',
  town: `We only deliver in ${shop.town}. Leave out the town if it is here.`,
  phone: 'This number looks too short.',
};

let shownProblem = '';
let editsAddress = false;
let shownTotal = null;

const minutesFromNow = (minutes) => now() + minutes * 60_000;

// ---------- where it goes ----------

const problemText = (...codes) =>
  codes.includes(shownProblem) && html`<p class="problem" id="place-problem">${PROBLEMS[shownProblem]}</p>`;

const tablePicker = () => html`
  <fieldset class="plan" id="place">
    <legend class="hidden">Your table</legend>
    ${art('app', 'tables')}
    ${TABLES.map(
      ([x, y], index) => html`
        <label style="left:${(x / PLAN.width) * 100}%;top:${(y / PLAN.height) * 100}%">
          <input
            type="radio"
            name="table"
            value="${index + 1}"
            aria-label="Table ${index + 1}"
            data-change="choose-table"
            ${me().place.table === index + 1 ? 'checked' : ''}
          />
          <span aria-hidden="true">${index + 1}</span>
        </label>
      `,
    )}
  </fieldset>
  ${
    problemText('table') ||
    html`<p class="soft caption">
      Its number is on the wood.
      <button class="link" type="button" data-do="take-away-instead">Take away instead</button>
    </p>`
  }
`;

function collectPicker() {
  const { open, next } = kitchen();
  const times = collectTimes(now(), shop.hours);
  const chosen = times.includes(me().place.collectAt) ? me().place.collectAt : 0;
  return html`
    <section class="collect" id="place">
      <span class="thing">${art('app', 'to-go')}</span>
      <label class="field">
        <span>Collect it</span>
        <select data-change="choose-time">
          ${open && html`<option value="0">Soonest, ${clockTime(minutesFromNow(rules.minutes.takeaway))}</option>`}
          ${times.map((time) => html`<option value="${time}" ${time === chosen ? 'selected' : ''}>${whenText(time)}</option>`)}
        </select>
        <small>${open ? shop.address : `We open at ${whenText(next)}.`}</small>
      </label>
    </section>
  `;
}

const fieldWithProblem = () => shownProblem && (shownProblem === 'phone' ? 'phone' : 'street');

const addressField = (name, label, attributes = '') => html`
  <label class="field">
    <span>${label}</span>
    <input
      id="address-${name}"
      name="${name}"
      value="${me().place[name]}"
      maxlength="${name === 'phone' ? 24 : 120}"
      autocomplete="${{ street: 'street-address', phone: 'tel', note: 'off' }[name]}"
      ${name === 'phone' ? 'type=tel' : ''}
      ${name === fieldWithProblem() ? 'aria-invalid=true aria-describedby=place-problem' : ''}
      data-input="type-address"
    />
    ${attributes}
  </label>
`;

function addressCard() {
  const { street, phone, note } = me().place;
  if (street && !editsAddress && !shownProblem) {
    return html`
      <section class="parcel-label" id="place">
        <div>
          <p>To</p>
          <h2>${myCard().name || 'You'}</h2>
          <p>${street}<br />${shop.town}</p>
          <small>${[phone, note].filter(Boolean).join(' · ')}</small>
        </div>
        <span class="stamp">${art('decor', 'parcel')}</span>
        <button class="link" type="button" data-do="edit-address">Change</button>
      </section>
    `;
  }
  return html`
    <section class="address" id="place">
      ${addressField('street', `Street and number, ${shop.town}`, problemText('street', 'number', 'town'))}
      <div class="two">
        ${addressField('phone', 'Phone', problemText('phone'))} ${addressField('note', 'A note for the door')}
      </div>
      <p class="soft caption">
        We only deliver in ${shop.town}.
        <button class="link" type="button" data-do="take-away-instead">Take away instead</button>
      </p>
    </section>
  `;
}

const place = () =>
  ({ dinein: tablePicker, takeaway: collectPicker, delivery: addressCard })[me().place.way]();

function title() {
  const { way, table } = me().place;
  if (way === 'takeaway') return 'Ready to go';
  if (way === 'delivery') return 'To your door';
  return table ? `Table ${table}, please` : 'Which table?';
}

// ---------- what is in it ----------

function basketLine(line, index, sums) {
  const item = findItem(line.id);
  const position = me().basket.lines.indexOf(line);
  return html`
    <li>
      <button type="button" data-do="edit-line" data-value="${position}">
        <span class="thumb">${itemArt(item, line.chosen)}</span>
        <span class="grow"
          ><b>${item.name}</b
          ><small
            >${[choiceText(item, line.chosen)].filter(Boolean).map((text) => `${text} `)}<span class="change"
              >Change</span
            ></small
          ></span
        >
        <span class="quantity">${line.quantity}</span>
        <span class="money">${exactMoney(sums.each[index] * line.quantity)}</span>
      </button>
    </li>
  `;
}

const leftHere = () =>
  linesLeftHere().map(
    (line) =>
      html`<p class="note">
        ${findItem(line.id).name} is dine in only: he melts on the way. He is not in this order.
      </p>`,
  );

function suggestion() {
  if (me().place.way !== 'delivery') return null;
  const better = cheaperWith();
  if (!better) return null;
  const { item, total } = better;
  return html`
    <section class="cheaper">
      <span class="thumb">${itemArt(item)}</span>
      <p class="grow">
        <b>${item.name} would make it cheaper</b>
        <small>Add ${money(item.price)} and delivery is free. You pay ${exactMoney(total)}.</small>
      </p>
      <button
        class="round add"
        type="button"
        data-do="add-cheaper"
        data-value="${item.id}"
        aria-label="Add ${item.name}"
      >
        ${icon('plus')}
      </button>
    </section>
  `;
}

/** The face of the cat that brought it, if a cat did. */
function voucherFace(voucher) {
  const cat = cats.find(({ name }) => voucher.from.startsWith(name));
  return html`<span class="face awake">${cat ? faceArt(cat) : art('decor', 'rosette')}</span>`;
}

function voucherRow(sums) {
  if (isGuest() || !usableVouchers().length) return null;
  const voucher = voucherInUse();
  const waiting = chosenVoucherWaits();
  if (!voucher) {
    const count = usableVouchers().length;
    return html`
      <button class="voucher quiet" type="button" data-do="choose-voucher">
        <span class="grow">${count === 1 ? 'You have a voucher' : `You have ${count} vouchers`}</span>
        <span class="link">See ${count === 1 ? 'it' : 'them'}</span>
      </button>
    `;
  }
  return html`
    ${
      waiting &&
      html`<p class="note">
        ${voucherTitle(waiting.voucher)}: ${waiting.problem.toLowerCase()}. We kept it for you.
      </p>`
    }
    <button class="voucher" type="button" data-do="choose-voucher">
      ${voucherFace(voucher)}
      <span class="grow"><b>${voucherTitle(voucher)}</b><small>${voucher.from}</small></span>
      <span class="link">Change</span>
      <span class="money">−${exactMoney(sums.voucher)}</span>
    </button>
  `;
}

const sumLine = (name, amount, className = '') =>
  html`<div class="${className}">
    <dt>${name}</dt>
    <dd>${amount}</dd>
  </div>`;

function sumList(sums) {
  const { way } = me().place;
  const limit = freeDeliveryFrom(myLevel().level, shop.freeFrom);
  const deliveryName = sums.fee && limit ? `Delivery, free from ${money(limit)}` : 'Delivery';
  return html`
    <dl class="sums">
      ${(sums.nap > 0 || way === 'delivery' || sums.voucher > 0) && sumLine('Items', exactMoney(sums.items))}
      ${sums.nap > 0 && sumLine(`Nap hour, ${rules.napHour.percent}% off drinks`, `−${exactMoney(sums.nap)}`, 'good')}
      ${sums.voucher > 0 && sumLine('Voucher', `−${exactMoney(sums.voucher)}`, 'good')}
      ${way === 'delivery' && sumLine(deliveryName, sums.fee ? exactMoney(sums.fee) : 'Free')}
      ${sumLine('Total', exactMoney(sums.total), 'total')}
    </dl>
  `;
}

const PAY = { dinein: 'Pay at your table.', takeaway: 'Pay at the counter.', delivery: 'Pay at the door.' };

function footer(sums) {
  const { way } = me().place;
  if (orderProblem() === 'closed') {
    const { next } = kitchen();
    return html`
      <footer class="foot">
        <p>We open at ${whenText(next)}. Your basket is safe.</p>
        <div class="button-pair">
          <button class="button" type="button" data-do="take-away-instead">Collect it then</button>
          <button class="button line" type="button" data-do="practice-time">Try it as at 2:20 pm</button>
        </div>
      </footer>
    `;
  }
  const paws = sums.paws === 1 ? '1 paw' : `${sums.paws} paws`;
  return html`
    <footer class="foot">
      <button class="button wide" type="button" data-do="place-order">
        <span>${isGuest() ? 'Get a card and order' : 'Place order'}</span
        ><span>${exactMoney(sums.total)}</span>
      </button>
      <p>${PAY[way]} ${sums.paws > 0 && `This brings ${paws}.`}</p>
    </footer>
  `;
}

const empty = () => html`
  <div class="basket">
    ${backBar('Your basket', '/order')}
    <div class="page empty">
      <span class="sleeper-in-box">${art('decor', 'parcel')}</span>
      <h2>Nothing here yet</h2>
      ${leftHere()}
      <button class="button" type="button" data-do="to-menu">See the menu</button>
    </div>
  </div>
`;

function view() {
  const lines = basketLines();
  if (!lines.length) return empty();
  const sums = basketSums();
  shownTotal = sums.total;
  const freeLarge =
    lines.some(({ chosen }) => chosen.size === 'Large') && largeIsFree(myLevel().level, madeAt());
  return html`
    <div class="basket">
      ${backBar(title(), '/order', html`<button class="link" type="button" data-do="clear-basket">Clear all</button>`)}
      <div class="page tight">
        ${place()}
        <ul class="lines">
          ${lines.map((line, index) => basketLine(line, index, sums))}
        </ul>
        ${leftHere()}
        <button class="link more" type="button" data-do="to-menu">${icon('plus')} Add something else</button>
        ${suggestion()} ${voucherRow(sums)} ${sumList(sums)}
        ${freeLarge && html`<p class="note">Tuesday: the larger cups cost the same, for ${myLevel().level.name} members.</p>`}
      </div>
      ${footer(sums)}
    </div>
  `;
}

export const basket = { view, tab: 'order', isPlain: true };

// ---------- choosing a voucher ----------

const voucherChoice = ({ voucher, off, problem }, inUse) => html`
  <li>
    <button
      type="button"
      data-do="use-voucher"
      data-value="${voucher.id}"
      ${off || (voucher.free && voucher.free !== 'drink') ? '' : 'disabled'}
    >
      ${voucherFace(voucher)}
      <span class="grow">
        <b>${voucherTitle(voucher)}</b>
        <small>${problem || `${voucher.from}, ${untilText(voucher)}`}</small>
      </span>
      ${voucher === inUse ? html`<span class="tick" aria-label="In use">${icon('tick')}</span>` : off > 0 && html`<span class="money">−${exactMoney(off)}</span>`}
    </button>
  </li>
`;

export const voucherSheet = {
  view: () => html`
    <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
      ${icon('close')}
    </button>
    <div class="sheet-body">
      <div class="sheet-words">
        <h1 id="sheet-title">One for each order</h1>
        <ul class="voucher-list">
          ${vouchersForBasket().map((entry) => voucherChoice(entry, voucherInUse()))}
        </ul>
        <button class="link" type="button" data-do="use-voucher" data-value="none">
          Keep them all for later
        </button>
      </div>
    </div>
  `,
};

// ---------- what the buttons do ----------

/** Chooses a voucher. A free dish that is not in the basket yet is added. */
function useVoucher(id) {
  const { free } = usableVouchers().find((voucher) => voucher.id === id) || {};
  const isDish = free && free !== 'drink' && findItem(free);
  if (isDish && !basketLines().some((line) => line.id === free)) addToBasket(free, {});
  change((record) => (record.basket.voucher = id));
}

let isPlacing = false;

function showProblem(problem) {
  shownProblem = problem;
  render();
  const spot = document.getElementById('place');
  spot.scrollIntoView({ block: 'center' });
  (spot.querySelector('[aria-invalid]') || spot.querySelector('input')).focus({ preventScroll: true });
}

function tryToPlace() {
  if (isGuest()) {
    comeBackTo('/basket');
    go('/welcome');
    return;
  }
  const problem = orderProblem();
  if (problem) {
    if (problem === 'closed') render();
    else showProblem(problem);
    return;
  }
  if (!navigator.onLine) {
    showNotice('No connection. Your basket is safe.', { action: 'Try again', run: tryToPlace, stays: true });
    return;
  }
  const { total } = basketSums();
  if (total !== shownTotal) {
    render();
    showNotice(`Your total is now ${exactMoney(total)}. Tap again if that is fine.`);
    return;
  }
  hideNotice();
  const { order, saved } = placeOrder();
  go(`/following/${order.id}`, { replace: true });
  if (!saved) showNotice('This phone is full, so the app will forget this order when you close it.');
}

export const actions = {
  'choose-table'(element) {
    change(({ place }) =>
      Object.assign(place, { table: Number(element.value), tableDay: startOfDay(now()) }),
    );
    shownProblem = '';
    render();
  },
  'choose-time'(element) {
    change((record) => (record.place.collectAt = Number(element.value)));
    render();
  },
  'type-address'(element) {
    editsAddress = true;
    change((record) => (record.place[element.name] = element.value));
    if (shownProblem) {
      shownProblem = '';
      element.removeAttribute('aria-invalid');
      document.getElementById('place-problem')?.remove();
    }
  },
  'edit-address'() {
    editsAddress = true;
    render();
    document.getElementById('address-street').focus();
  },
  'take-away-instead'() {
    change((record) => (record.place.way = 'takeaway'));
    shownProblem = '';
    render();
  },
  'edit-line': (element) => openSheet(`line/${element.dataset.value}`),
  'add-cheaper'(element) {
    addToBasket(element.dataset.value, {});
    render();
  },
  'choose-voucher': () => openSheet('voucher'),
  'use-voucher'(element) {
    useVoucher(element.dataset.value);
    back();
  },
  /** From the card or from a cat: straight to the basket when the gift is a dish. */
  'use-now'(element) {
    useVoucher(element.dataset.value);
    go(countItems() ? '/basket' : '/order');
  },
  'clear-basket'() {
    const before = structuredClone(me().basket);
    change(clearBasket);
    render();
    showNotice('Basket cleared.', {
      action: 'Undo',
      run() {
        change((record) => (record.basket = before));
        render();
      },
      stays: true,
    });
  },
  'to-menu': () => go('/order'),
  'place-order'() {
    if (isPlacing) return;
    isPlacing = true;
    setTimeout(() => (isPlacing = false), 600); // a double tap is one order
    editsAddress = false;
    tryToPlace();
  },
};

/** The bar above the tabs, on every tab while something is in the basket. */
export function basketBar() {
  const count = countItems();
  if (!count) return null;
  const sums = basketSums();
  const { way, table } = me().place;
  const hint = {
    dinein: table ? `Dine in, table ${table}` : 'Dine in',
    takeaway: 'Take away',
    delivery: sums.untilFreeDelivery
      ? `${money(sums.untilFreeDelivery)} more and delivery is free`
      : 'Delivery',
  }[way];
  return html`
    <a class="basket-bar" href="#/basket">
      <span class="count">${count}</span>
      <span class="grow"><b>Basket</b><small>${hint}</small></span>
      <b>${exactMoney(sums.total + sums.voucher)}</b>
    </a>
  `;
}
