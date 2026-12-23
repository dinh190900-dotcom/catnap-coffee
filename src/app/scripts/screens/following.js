// Following an order: the glass fills while it is made.
import { exactMoney } from '../../../shared/money.js';
import { shop } from '../../../shop/scripts/content.js';
import rules from '../../rules.json';
import { art, albumArt, icon, itemArt, lyingCat } from '../art.js';
import { cats, isDone, photoTask, whyNotNow } from '../cats.js';
import { clockTime, dayMonth, whenText } from '../clock.js';
import { choiceText, findItem, nameOf } from '../data/catalog.js';
import { cancelOrder, findOrder, secondsMaking, stepOf, undoCancel } from '../data/orders.js';
import { html } from '../html.js';
import { render } from '../navigation.js';
import { showNotice } from '../notice.js';
import { LEVELS } from '../rules/levels.js';
import { backBar } from './parts.js';
import { benefits } from './card.js';

const STEPS = {
  dinein: ['received', 'making', 'done'],
  takeaway: ['received', 'making', 'done'],
  delivery: ['received', 'making', 'travelling', 'done'],
};

const STEP_NAMES = {
  received: () => 'We have it',
  making: () => 'Being made',
  travelling: () => 'On the way',
  done: ({ way }) => ({ dinein: 'At your table', takeaway: 'At the counter', delivery: 'At your door' })[way],
};

export function orderTitle(order) {
  const step = stepOf(order);
  if (step === 'cancelled') return 'Cancelled';
  if (step === 'done') {
    return { dinein: 'Enjoy it', takeaway: 'Ready at the counter', delivery: 'It’s at your door' }[order.way];
  }
  const time = whenText(order.ready || order.at);
  return {
    dinein: `With you around ${time}`,
    takeaway: `Ready at ${time}`,
    delivery: `At your door around ${time}`,
  }[order.way];
}

const where = (order) =>
  ({
    dinein: `Table ${order.table}. No need to come and get it.`,
    takeaway: `${shop.address}. Say your name at the counter.`,
    delivery: `${order.street}, ${shop.town}`,
  })[order.way];

/** The glass is as full as the time that has passed, also when the screen is drawn again. */
function pouring(order) {
  if (!order.starts) return '';
  const { passed, all } = secondsMaking(order);
  return `--full:${Math.min(1, passed / all)};animation-duration:${all}s;animation-delay:${-passed}s`;
}

function making(order) {
  const step = stepOf(order);
  const [first, second] = order.lines
    .map((line) => ({ item: findItem(line.id), line }))
    .filter(({ item }) => item);
  const guard = cats.find(({ art: drawn }) => drawn === 'Bean') || cats[0];
  return html`
    <div class="making is-${step}" aria-hidden="true">
      ${
        first &&
        html`<span class="filling ${first.item.kind}">
          <span class="ghost">${itemArt(first.item, first.line.chosen)}</span>
          <span class="poured" style="${pouring(order)}">${itemArt(first.item, first.line.chosen)}</span>
        </span>`
      }
      ${second && html`<span class="beside">${itemArt(second.item, second.line.chosen)}</span>`}
      ${lyingCat(guard)}
    </div>
    <span class="plank wide"></span>
  `;
}

function stepList(order) {
  const steps = STEPS[order.way];
  const at = steps.indexOf(stepOf(order));
  return html`
    <ol class="steps">
      ${steps.map((step, index) => {
        const state = index < at || at === steps.length - 1 ? 'done' : index === at ? 'now' : '';
        const time =
          step === 'received'
            ? clockTime(order.at)
            : step === 'done' && at < index
              ? `about ${clockTime(order.ready)}`
              : '';
        return html`
          <li class="${state}" ${state === 'now' ? 'aria-current=step' : ''}>
            <i>${state === 'done' && icon('tick')}</i><b>${STEP_NAMES[step](order)}</b><span>${time}</span>
          </li>
        `;
      })}
    </ol>
  `;
}

/** While the guest waits at the table: a cat whose photo is still missing. */
function whileYouWait(order) {
  if (order.way !== 'dinein' || whyNotNow('photo')) return null;
  const cat = cats.find((one) => !isDone(one, 'photo'));
  if (!cat) return null;
  return html`
    <a class="wait" href="#/cats/${cat.id}">
      <span class="polaroid">${albumArt(cat, 0)}</span>
      <span class="grow">
        <h2>Is ${cat.name} around?</h2>
        <span
          >${photoTask(cat).title}, without flash, is $${photoTask(cat).off} off your next order from
          $${rules.offFrom}.</span
        >
      </span>
    </a>
  `;
}

function newLevel(order) {
  const level = LEVELS.find(({ id }) => id === order.newLevel);
  if (!level || order.cancelled) return null;
  return html`
    <section class="new-level">
      ${art('decor', 'stamp')}
      <div>
        <h2>You are ${level.name} now</h2>
        <p>${level.why} ${benefits(level)[0]}.</p>
      </div>
    </section>
  `;
}

const receipt = (order) => html`
  <section class="receipt">
    <ul>
      ${order.lines.map((line) => {
        const item = findItem(line.id);
        const details = item && choiceText(item, line.chosen);
        return html`<li>
          <span
            >${line.quantity > 1 && `${line.quantity} × `}${nameOf(line.id)}<small>${details}</small></span
          >
          <span>${exactMoney(line.each * line.quantity)}</span>
        </li>`;
      })}
      ${order.nap > 0 && html`<li class="good"><span>Nap hour</span><span>−${exactMoney(order.nap)}</span></li>`}
      ${order.voucher && html`<li class="good"><span>${order.voucher.from}</span><span>−${exactMoney(order.voucher.off)}</span></li>`}
      ${order.fee > 0 && html`<li><span>Delivery</span><span>${exactMoney(order.fee)}</span></li>`}
      <li class="total"><span>Total</span><span>${exactMoney(order.total)}</span></li>
    </ul>
  </section>
`;

const notFound = () =>
  html`${backBar('Order', '/card')}
    <p class="page">We can’t find this order on this phone.</p>`;

let shownStep = '';

function view([id]) {
  const order = findOrder(id);
  if (!order) return notFound();
  const step = stepOf(order);
  shownStep = step;
  if (step === 'cancelled') {
    return html`
      ${backBar('Cancelled', '/home')}
      <div class="page">
        <p>Nothing to pay. ${order.voucher && 'Your voucher is back on your card.'}</p>
        ${receipt(order)}
        <a class="button" href="#/order">See the menu</a>
      </div>
    `;
  }
  const isPast = !order.starts;
  return html`
    <div class="following">
      <header class="scene">
        ${backBar(isPast ? dayMonth(order.at) : orderTitle(order), '/home')}
        <p class="soft">${where(order)}</p>
        ${making(order)}
      </header>
      ${!isPast && stepList(order)}
      <div class="page tight">
        ${newLevel(order)} ${whileYouWait(order)} ${receipt(order)}
        ${step === 'received' && html`<button class="link danger" type="button" data-do="cancel-order" data-value="${id}">Cancel order</button>`}
        ${!isPast && step !== 'done' && html`<p class="soft centred small">Practice order: nothing is sent, and time runs faster.</p>`}
      </div>
    </div>
  `;
}

/** Called every second. Draws the screen again when the order moves on. */
function onTick([id]) {
  const order = findOrder(id);
  if (order && stepOf(order) !== shownStep) render();
}

export const following = { view, tab: 'order', onTick, isLive: true };

export const actions = {
  'cancel-order'(element) {
    const order = findOrder(element.dataset.value);
    const usedVoucher = Boolean(order.voucher);
    const isCancelled = cancelOrder(order);
    render();
    if (isCancelled) {
      showNotice(usedVoucher ? 'Cancelled. Your voucher is back.' : 'Cancelled.', {
        action: 'Undo',
        run() {
          undoCancel(order);
          render();
        },
      });
    } else showNotice('It’s being made. Please ask at the counter.');
  },
};
