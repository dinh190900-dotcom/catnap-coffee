// Home: the room, the usual order, and what is worth knowing today.
import rules from '../../rules.json';
import { shop } from '../../../shop/scripts/content.js';
import { itemArt } from '../art.js';
import { cats, farCats, latestMoment, nearCats, photoTask } from '../cats.js';
import { backToRealTime, clockTime, isPractising, now, whenText } from '../clock.js';
import { isNapHour, openingAt } from '../rules/days.js';
import { largeIsFree } from '../rules/levels.js';
import { costOf, usableVouchers } from '../data/basket.js';
import { choiceText, findItem } from '../data/catalog.js';
import { openOrders, usualOrder } from '../data/orders.js';
import { change, isGuest, me, myCard, myLevel } from '../data/people.js';
import { exactMoney, money } from '../../../shared/money.js';
import { html } from '../html.js';
import { go, render } from '../navigation.js';
import { room } from './room.js';
import { orderTitle } from './following.js';
import { untilText, voucherTitle } from './parts.js';

function headline() {
  if (isGuest()) return ['The cats are watching', 'With a card, they come down to your sofa.'];
  const moment = latestMoment();
  if (nearCats().length === cats.length) return ['Everyone is with you', 'All the cats know you now.'];
  if (!moment) return ['Your sofa is free', nextCat()];
  const { cat, taskId } = moment;
  return [
    taskId === 'cat' ? `${cat.name} fell asleep beside you` : `${cat.name} came down to your sofa`,
    nextCat(),
  ];
}

/** Another cat of the shelf each day. */
function nextCat() {
  const far = farCats();
  const cat = far[new Date(now()).getDate() % far.length];
  const { title, off } = photoTask(cat);
  return html`Today ${cat.name} is watching you.
    <a class="link" href="#/cats/${cat.id}">${title}: ${money(off)} off</a>`;
}

/** "Your usual", as one shelf with one button. */
export function usualBox() {
  const usual = usualOrder();
  if (!usual) return null;
  const names = usual.lines.map(({ id, chosen, quantity }) => {
    const item = findItem(id);
    const details = choiceText(item, chosen).toLowerCase();
    return `${quantity > 1 ? `${quantity} × ` : ''}${item.name}${details && ` with ${details}`}`;
  });
  return html`
    <section class="usual">
      <div class="pair">
        ${usual.lines.slice(0, 2).map(({ id, chosen }) => itemArt(findItem(id), chosen))}
      </div>
      <div class="words">
        <h2>${usual.isUsual ? 'Your usual' : 'Last time'}</h2>
        <p>${names.join(', ')}</p>
        ${usual.isShort && html`<p>The rest is not on the menu now.</p>`}
      </div>
      <button class="button small" type="button" data-do="order-again">
        ${exactMoney(costOf(usual.lines))} again
      </button>
    </section>
  `;
}

function newsLines() {
  const time = now();
  const { open, until, next } = openingAt(time, shop.hours);
  const { from, to, percent } = rules.napHour;
  const hour = (value) => clockTime(new Date(time).setHours(value, 0));
  const vouchers = isGuest() ? [] : usableVouchers();
  return [
    ...openOrders().map((order) => ({
      text: orderTitle(order),
      side: 'Follow',
      link: `#/following/${order.id}`,
      strong: true,
    })),
    {
      text: open ? 'Open today' : 'Closed now',
      side: open ? `until ${clockTime(until)}` : next && `opens ${whenText(next)}`,
    },
    {
      text: `Nap hour, ${percent}% off drinks here`,
      side: isNapHour(time) ? `until ${hour(to)}` : `${hour(from).replace(' pm', '')} to ${hour(to)}`,
    },
    largeIsFree(myLevel().level, time) && {
      text: 'Tuesday: the larger cup costs the same',
      side: 'today',
    },
    ...vouchers.slice(0, 2).map((voucher) => ({
      text: voucherTitle(voucher),
      side: untilText(voucher),
      link: '#/card',
    })),
  ].filter(Boolean);
}

const line = ({ text, side, link, strong }) =>
  link
    ? html`<li>
        <a href="${link}" class="${strong ? 'strong' : ''}"><span>${text}</span><span>${side}</span></a>
      </li>`
    : html`<li><span>${text}</span><span>${side}</span></li>`;

function view() {
  const [title, text] = headline();
  return html`
    <div class="home">
      <div class="room-frame">${room()}</div>
      <div class="page">
        <h1>${title}</h1>
        <p class="soft">${text}</p>
        ${
          isGuest()
            ? html`
                <div class="button-pair">
                  <a class="button" href="#/welcome">Get my card</a>
                  <a class="button line" href="#/sign-in">Sign in</a>
                </div>
              `
            : usualBox()
        }
        <ul class="rows">
          ${newsLines().map(line)}
        </ul>
        ${
          isPractising() &&
          html`<button class="link" type="button" data-do="real-time">
            Practice time. Back to real time
          </button>`
        }
      </div>
    </div>
  `;
}

export const home = { view, tab: 'home' };

export const actions = {
  'real-time'() {
    backToRealTime();
    render();
  },
  /** Fills the basket with the usual order. Things that were already in it stay. */
  'order-again'() {
    const usual = usualOrder();
    if (!me().basket.lines.length) {
      change((record) => {
        record.basket.lines = usual.lines;
      });
    } else {
      change((record) => {
        for (const line of usual.lines) {
          const same = record.basket.lines.find(
            ({ id, chosen }) => id === line.id && JSON.stringify(chosen) === JSON.stringify(line.chosen),
          );
          if (!same) record.basket.lines.push(line);
        }
      });
    }
    go('/basket');
  },
};
