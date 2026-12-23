// The Order tab: how to get it, the usual, and the shelves.
import { deliveryFee, shop } from '../../../shop/scripts/content.js';
import { money } from '../../../shared/money.js';
import rules from '../../rules.json';
import { art, icon, itemArt } from '../art.js';
import { clockTime, moveToAfternoon, now, whenText } from '../clock.js';
import { addToBasket, kitchen, linesLeftHere, usableVouchers } from '../data/basket.js';
import { defaultChoices, findItem, menuSections } from '../data/catalog.js';
import { change, isGuest, me, myLevel } from '../data/people.js';
import { html } from '../html.js';
import { openSheet, render } from '../navigation.js';
import { showNotice } from '../notice.js';
import { isNapHour } from '../rules/days.js';
import { freeDeliveryFrom } from '../rules/levels.js';
import { usualBox } from './home.js';
import { voucherTitle } from './parts.js';

const WAYS = [
  ['dinein', 'Dine in', () => art('goods', 'mug')],
  ['takeaway', 'Take away', () => art('app', 'to-go')],
  ['delivery', 'Delivery', () => art('decor', 'parcel')],
];

const PANELS = {
  winter: 'blue',
  spring: 'pink',
  summer: 'blue',
  autumn: 'yellow',
  coffee: 'yellow',
  tea: 'green',
  food: 'yellow',
  goods: 'pink',
};

/** The three ways, as things on one shelf with paper tags. */
const wayPicker = () => html`
  <fieldset class="ways">
    <legend class="hidden">How would you like it?</legend>
    ${WAYS.map(
      ([way, name, picture]) => html`
        <label>
          <input
            type="radio"
            name="way"
            value="${way}"
            data-change="choose-way"
            ${me().place.way === way ? 'checked' : ''}
          />
          <span class="thing">${picture()}</span>
          <span class="tag">${name}</span>
        </label>
      `,
    )}
  </fieldset>
`;

function deliveryFact() {
  const limit = freeDeliveryFrom(myLevel().level, shop.freeFrom);
  if (!deliveryFee(0)) return `Free, in ${shop.town} only`;
  return `${money(shop.fee)}${limit ? `, free from ${money(limit)}` : ''}. ${shop.town} only`;
}

function fact() {
  const { way } = me().place;
  const { open, next } = kitchen();
  if (!open && next) {
    return html`
      <span>${way === 'takeaway' ? 'Collect it when we open,' : 'We open at'} ${whenText(next)}</span>
      <button class="link" type="button" data-do="practice-time">Try it as at 2:20 pm</button>
    `;
  }
  return {
    dinein: html`<span>Brought to your table in about ${rules.minutes.dinein} minutes</span>`,
    takeaway: html`<span>Ready in about ${rules.minutes.takeaway} minutes, or later today</span>`,
    delivery: html`<span>${deliveryFact()}</span>`,
  }[way];
}

const WHY_NOT = 'Dine in only: he melts';

function shelfItem(item) {
  const stays = item.dineInOnly && me().place.way !== 'dinein';
  return html`
    <li class="${stays ? 'stays' : ''}">
      <button
        class="stand"
        type="button"
        data-do="open-item"
        data-value="${item.id}"
        aria-label="${item.name}, choices"
      >
        ${itemArt(item)}
      </button>
      <span class="plank"></span>
      <div class="under">
        <span class="name">${item.name}</span>
        ${
          stays
            ? html`<small>${WHY_NOT}</small>`
            : html`
                <button
                  class="price"
                  type="button"
                  data-do="quick-add"
                  data-value="${item.id}"
                  aria-label="Add ${item.name}, ${money(item.price)}"
                >
                  ${money(item.price)}<i>${icon('plus')}</i>
                </button>
              `
        }
      </div>
    </li>
  `;
}

const section = ({ id, name, items, early }) => html`
  <section class="board ${PANELS[id]}" id="part-${id}">
    <h2>${name}</h2>
    ${early && html`<p class="soft">A week early, for Lap members.</p>`}
    <ul class="shelf ${id === 'goods' ? 'three' : ''}">
      ${items.map(shelfItem)}
    </ul>
  </section>
`;

function sections() {
  const all = menuSections(myLevel().level, now());
  if (me().place.way !== 'delivery') return all;
  return [...all.filter(({ id }) => id === 'goods'), ...all.filter(({ id }) => id !== 'goods')];
}

const cardFirst = () => html`
  <p class="note">To order, you need a card. It is free. <a class="link" href="#/welcome">Get my card</a></p>
`;

/** The voucher that was picked with "Use it now". */
function readyVoucher() {
  const voucher = usableVouchers().find(({ id }) => id === me().basket.voucher);
  if (!voucher) return null;
  const when = voucher.off ? `from ${money(rules.offFrom)}` : 'just add it';
  return html`<p class="note good">${voucherTitle(voucher)} is ready, ${when}.</p>`;
}

function view() {
  const parts = sections();
  const napping = me().place.way === 'dinein' && isNapHour(now());
  return html`
    <div class="order">
      <header class="counter">
        <h1>Where will you have it?</h1>
        ${wayPicker()}
        <p class="fact">${fact()}</p>
      </header>
      <div class="page tight">${isGuest() ? cardFirst() : usualBox()}${readyVoucher()}</div>
      <nav class="parts" aria-label="Parts of the menu">
        ${parts.map(
          ({ id, name }) => html`
            <button type="button" data-do="jump" data-value="${id}">
              ${name.replace(' and others', '')}
            </button>
          `,
        )}
      </nav>
      <div class="boards">
        ${
          napping &&
          html`<p class="note">
            Nap hour until ${clockTime(new Date(now()).setHours(rules.napHour.to, 0))}:
            ${rules.napHour.percent}% off drinks here.
          </p>`
        }
        ${parts.map(section)}
      </div>
    </div>
  `;
}

/** Marks the part of the menu that is on the screen. */
function onScroll(screen) {
  const line = screen.querySelector('.parts').getBoundingClientRect().bottom + 40;
  const boards = [...screen.querySelectorAll('.board')];
  const atEnd = screen.scrollTop + screen.clientHeight >= screen.scrollHeight - 4;
  const passed = boards.filter((board) => board.getBoundingClientRect().top <= line);
  const here = atEnd ? boards.at(-1) : passed.at(-1) || boards[0];
  for (const button of screen.querySelectorAll('.parts button')) {
    const isHere = here.id === `part-${button.dataset.value}`;
    if (isHere && !button.hasAttribute('aria-current')) {
      const strip = button.parentElement;
      strip.scrollTo({ left: button.offsetLeft - strip.clientWidth / 2 + button.offsetWidth / 2 });
    }
    button.toggleAttribute('aria-current', isHere);
  }
}

export const order = { view, tab: 'order', onScroll };

/** Says it when something in the basket cannot travel. */
function setWay(way) {
  const before = me().place.way;
  change((record) => (record.place.way = way));
  const left = linesLeftHere();
  render();
  if (left.length && before === 'dinein') {
    showNotice(`${findItem(left[0].id).name} stays here: he melts. We left him out.`, {
      action: 'Undo',
      run: () => setWay(before),
      stays: true,
    });
  }
}

export const actions = {
  'choose-way': (element) => setWay(element.value),
  'open-item': (element) => openSheet(`item/${element.dataset.value}`),
  'quick-add'(element) {
    const item = findItem(element.dataset.value);
    if (item.kind === 'product' && item.groups.length) {
      openSheet(`item/${item.id}`); // a size or colour must be chosen
      return;
    }
    const chosen = defaultChoices(item);
    addToBasket(item.id, chosen);
    render();
    showNotice(
      `${item.name} added`,
      item.groups.length ? { action: 'Choices', run: () => editLast(item, chosen) } : {},
    );
  },
  jump(element) {
    const screen = document.getElementById('screen');
    const board = document.getElementById(`part-${element.dataset.value}`);
    const bar = screen.querySelector('.parts').offsetHeight;
    screen.scrollTo({ top: board.offsetTop - bar - 8, behavior: 'smooth' });
  },
  'practice-time'() {
    moveToAfternoon();
    render();
  },
};

function editLast(item, chosen) {
  const index = me().basket.lines.findIndex(
    (line) => line.id === item.id && JSON.stringify(line.chosen) === JSON.stringify(chosen),
  );
  if (index >= 0) openSheet(`line/${index}`);
}
