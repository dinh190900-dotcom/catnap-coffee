// The member card: level, vouchers, what each level brings, and past orders.
import { exactMoney, money } from '../../../shared/money.js';
import { shop } from '../../../shop/scripts/content.js';
import rules from '../../rules.json';
import { art, lyingCat } from '../art.js';
import { cats } from '../cats.js';
import { clockTime, dayMonth, now } from '../clock.js';
import { nameOf } from '../data/catalog.js';
import { stepOf } from '../data/orders.js';
import { isGuest, leave, me, myCard, myPaws } from '../data/people.js';
import { html } from '../html.js';
import { go } from '../navigation.js';
import { addDays, isNapHour } from '../rules/days.js';
import { isUsable } from '../rules/vouchers.js';
import { freeDeliveryFrom, levelFor, LEVELS } from '../rules/levels.js';
import { untilText, voucherTitle } from './parts.js';

const PAST_VOUCHER_DAYS = 30;
const SHOWN_ORDERS = 5;

const monthName = (month) => new Date(2026, month - 1, 1).toLocaleString('en-US', { month: 'long' });

/** What a level adds to the one below it. */
export function benefits(level) {
  const delivery = freeDeliveryFrom(level, shop.freeFrom);
  const below = LEVELS[LEVELS.indexOf(level) - 1];
  return [
    level.freeDeliveryFrom && `Free delivery from ${money(delivery)}`,
    level.monthlyDrink && 'One free drink each month',
    level.earlySeason && 'The next season’s drinks a week early',
    level.largeDay && !below?.largeDay && 'A larger drink for the same price on Tuesdays',
  ].filter(Boolean);
}

/** Everything a member of this level has now. */
function allBenefits(level) {
  const own = LEVELS.slice(0, LEVELS.indexOf(level) + 1).flatMap((one) =>
    benefits(one).filter((text) => one === level || !text.startsWith('Free delivery')),
  );
  const { from, to, percent } = rules.napHour;
  const { birthMonth } = me();
  return [
    ...own,
    birthMonth
      ? `A free drink in ${monthName(birthMonth)}, your birthday month`
      : 'A free drink in your birthday month',
    `Nap hour: ${percent}% off drinks here, ${from - 12} to ${to - 12} pm${isNapHour(now()) ? ', now' : ''}`,
  ];
}

/** The way from Blink to Lap, as a plank with a paw where the member is. */
function way(paws, next) {
  const last = LEVELS.at(-1).from;
  const at = (value) => Math.min(100, (value / last) * 100);
  return html`
    <div class="way" aria-hidden="true">
      <span class="paw" style="left:${at(paws)}%">${art('decor', 'stamp')}</span>
      <span class="plank"></span>
      ${LEVELS.map(
        ({ name, from }) => html`
          <small
            class="${levelFor(paws).level.name === name ? 'here' : ''}"
            style="${from === last ? 'right:0' : `left:${at(from)}%${from ? ';transform:translateX(-50%)' : ''}`}"
          >
            ${name}
          </small>
        `,
      )}
    </div>
    <p>${paws} ${paws === 1 ? 'paw' : 'paws'} this year. ${next.missing} more to ${next.next.name}.</p>
  `;
}

function voucherLine(voucher) {
  const words = html`<span>${voucherTitle(voucher)}<small>${voucher.from}</small></span>`;
  if (!isUsable(voucher, now())) {
    const side = voucher.used ? 'used' : `ended ${dayMonth(voucher.ends)}`;
    return html`<li class="soft">${words}<span>${side}</span></li>`;
  }
  return html`
    <li>
      <button type="button" data-do="use-now" data-value="${voucher.id}">
        ${words}<span>${untilText(voucher)}<b class="good">Use it</b></span>
      </button>
    </li>
  `;
}

function voucherList() {
  const recent = me().vouchers.filter(
    (voucher) => voucher.used || voucher.ends > addDays(now(), -PAST_VOUCHER_DAYS),
  );
  const sorted = recent.sort(
    (a, b) =>
      isUsable(b, now()) - isUsable(a, now()) || (isUsable(a, now()) ? a.ends - b.ends : b.ends - a.ends),
  );
  if (!sorted.length)
    return html`<p class="soft">None yet. <a class="link" href="#/cats">A cat may bring you one.</a></p>`;
  return html`<ul class="rows">
    ${sorted.slice(0, 12).map(voucherLine)}
  </ul>`;
}

function orderLine(order) {
  const names = order.lines.map((line) => nameOf(line.id)).join(', ');
  const today = new Date(order.at).toDateString() === new Date(now()).toDateString();
  return html`
    <li>
      <a href="#/following/${order.id}">
        <span
          >${names}<small
            >${today ? `today, ${clockTime(order.at)}` : dayMonth(order.at)}${stepOf(order) === 'cancelled' && ', cancelled'}</small
          ></span
        >
        <span>${exactMoney(order.total)}</span>
      </a>
    </li>
  `;
}

const guestView = () => html`
  <div class="page card-page">
    <h1>A card costs nothing</h1>
    <p class="soft">One dollar is one paw. Paws bring you closer to the cats.</p>
    <div class="button-pair">
      <a class="button" href="#/welcome">Get my card</a><a class="button line" href="#/sign-in">Sign in</a>
    </div>
    ${LEVELS.map(
      (level) => html`
        <h2>${level.name}${level.from > 0 && `, from ${level.from} paws`}</h2>
        <ul class="rows">
          ${(level.from ? benefits(level) : allBenefits(level)).map((text) => html`<li>${text}</li>`)}
        </ul>
      `,
    )}
  </div>
`;

function view() {
  if (isGuest()) return guestView();
  const paws = myPaws();
  const standing = levelFor(paws);
  const { level } = standing;
  const { name, favouriteCat } = myCard();
  const cat = cats.find(({ id }) => id === favouriteCat) || cats[0];
  const orders = me().orders.slice(0, SHOWN_ORDERS);
  const higher = LEVELS.slice(LEVELS.indexOf(level) + 1);
  return html`
    <div class="page card-page">
      <section class="member">
        ${lyingCat(cat)}
        <h1>${level.name}</h1>
        <p>${name}, friend of ${cat.name}</p>
        ${standing.next ? way(paws, standing) : html`<p class="top">The cats have chosen you. ${paws} paws this year.</p>`}
      </section>
      <h2>Vouchers</h2>
      ${voucherList()}
      <h2>What ${level.name} brings</h2>
      <ul class="rows">
        ${allBenefits(level).map((text) => html`<li>${text}</li>`)}
      </ul>
      ${higher.map(
        (one) => html`
          <h2>At ${one.name}, ${one.from - paws} paws away</h2>
          <ul class="rows soft">
            ${benefits(one).map((text) => html`<li>${text}</li>`)}
          </ul>
        `,
      )}
      ${
        orders.length > 0 &&
        html`<h2>Your last orders</h2>
          <ul class="rows">
            ${orders.map(orderLine)}
          </ul>`
      }
      <p class="soft small">One dollar is one paw, counted for 12 months.</p>
      <button class="link" type="button" data-do="sign-out">Sign out</button>
    </div>
  `;
}

export const card = { view, tab: 'card' };

export const actions = {
  'sign-out'() {
    leave();
    go('/welcome', { replace: true });
  },
};
