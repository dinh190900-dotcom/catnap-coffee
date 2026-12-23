// The sheet for one drink, dish or product: its choices, and how many.
import { exactMoney, roundToCents } from '../../../shared/money.js';
import { icon, itemArt } from '../art.js';
import { addToBasket, madeAt, MOST_OF_ONE, replaceLine, setQuantity } from '../data/basket.js';
import { defaultChoices, findItem } from '../data/catalog.js';
import { change, me, myLevel } from '../data/people.js';
import { html } from '../html.js';
import { back, currentRoute, render } from '../navigation.js';
import { showNotice } from '../notice.js';
import { largeIsFree } from '../rules/levels.js';
import { priceOfOne } from '../rules/prices.js';
import { segments, stepper } from './parts.js';

/** What is being chosen, until it goes into the basket: { key, item, line, chosen, quantity } */
let draft = {};

function readDraft([kind, value]) {
  const key = `${currentRoute().path} ${kind} ${value}`;
  if (draft.key === key) return;
  const line = kind === 'line' ? me().basket.lines[Number(value)] : null;
  const item = findItem(line ? line.id : value);
  draft = {
    key,
    item,
    line,
    chosen: item && { ...defaultChoices(item), ...line?.chosen },
    quantity: line?.quantity || 1,
  };
}

const cost = (chosen = draft.chosen) =>
  priceOfOne(draft.item, chosen, { level: myLevel().level, time: madeAt() });

/** The size is chosen by picking the cup. */
const cups = ({ items }) => html`
  <fieldset class="cups">
    <legend class="hidden">Size</legend>
    ${items.map(
      ([name], index) => html`
        <label class="${index ? 'large' : ''}">
          <input
            type="radio"
            name="size"
            value="${name}"
            data-change="draft-choice"
            ${draft.chosen.size === name ? 'checked' : ''}
          />
          <span class="stand">${itemArt(draft.item)}</span>
          <span class="tag">${name} <b>${exactMoney(cost({ ...draft.chosen, size: name }))}</b></span>
        </label>
      `,
    )}
  </fieldset>
`;

const single = () =>
  html`<div class="cups one"><span class="stand">${itemArt(draft.item, draft.chosen)}</span></div>`;

const priceNote = (name, extra) => (extra ? html`${name} <small>+${exactMoney(extra)}</small>` : name);

function madeWith({ contains, facts }) {
  if (contains) {
    const names = contains.map(([, name]) =>
      draft.chosen.milk === 'Oat milk' ? name.replace(/\bwhole milk\b/i, 'oat milk') : name,
    );
    return html`<p class="made">Made with ${names.join(', ')}.</p>`;
  }
  return html`<dl class="facts">
    ${facts.map(
      ([name, text]) =>
        html`<div>
          <dt>${name}</dt>
          <dd>${text}</dd>
        </div>`,
    )}
  </dl>`;
}

function view(params) {
  readDraft(params);
  const { item, line, chosen, quantity } = draft;
  if (!item) return null;
  const [sizes, ...others] = item.isDrink ? item.groups : [null, ...item.groups];
  const stays = item.dineInOnly && me().place.way !== 'dinein';
  const freeLarge = item.isDrink && largeIsFree(myLevel().level, madeAt());
  return html`
    <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
      ${icon('close')}
    </button>
    <div class="sheet-body">
      <div class="${item.kind === 'product' ? 'pink' : 'blue'}">
        ${sizes ? cups(sizes) : single()}<span class="plank"></span>
      </div>
      <div class="sheet-words">
        <h1 id="sheet-title">${item.name}</h1>
        <p class="soft">${item.text}</p>
        ${freeLarge && html`<p class="good">Tuesday: the larger cup costs the same.</p>`}
        ${others.map((group) =>
          segments(
            group.id,
            group.title,
            group.items.map(([name, extra]) => [name, priceNote(name, extra)]),
            chosen[group.id],
          ),
        )}
        ${
          line?.quantity > 1 &&
          item.groups.length > 0 &&
          !draft.isSplit &&
          html`<button class="link" type="button" data-do="split-draft">Change only one of them</button>`
        }
        ${madeWith(item)}
      </div>
    </div>
    <footer class="sheet-foot">
      ${
        stays
          ? html`<p>Dine in only: he melts on the way.</p>`
          : html`
              ${stepper(quantity, { remove: Boolean(line) && !draft.isSplit })}
              <button class="button wide" type="button" data-do="keep-draft">
                <span>${line ? (quantity ? 'Save' : 'Remove') : 'Add to basket'}</span>
                ${quantity > 0 && html`<span>${exactMoney(roundToCents(cost() * quantity))}</span>`}
              </button>
            `
      }
    </footer>
  `;
}

export const itemSheet = { view, onClose: () => (draft = {}) };

export function removeLine(line) {
  const before = structuredClone(me().basket);
  setQuantity(line, 0);
  if (!currentRoute().sheet) render(); // a sheet that closes draws the screen itself
  showNotice(`${findItem(line.id).name} removed`, {
    action: 'Undo',
    run() {
      change((record) => (record.basket = before));
      render();
    },
    stays: true,
  });
}

export const actions = {
  'draft-choice'(element) {
    draft.chosen[element.name] = element.value;
    render();
  },
  'draft-quantity'(element) {
    draft.quantity = Math.min(
      draft.isSplit ? draft.line.quantity : MOST_OF_ONE,
      Math.max(draft.line && !draft.isSplit ? 0 : 1, draft.quantity + Number(element.dataset.value)),
    );
    render();
  },
  /** One of three lattes with oat milk: it becomes a line of its own. */
  'split-draft'() {
    Object.assign(draft, { isSplit: true, quantity: 1 });
    render();
  },
  'keep-draft'() {
    if (!draft.item) return; // the second tap of two
    const { item, line, chosen, quantity, isSplit } = draft;
    draft = {};
    back();
    if (isSplit) {
      setQuantity(line, line.quantity - quantity);
      addToBasket(item.id, chosen, quantity);
    } else if (line && !quantity) removeLine(line);
    else if (line) replaceLine(line, { chosen, quantity });
    else {
      const fits = addToBasket(item.id, chosen, quantity);
      if (!fits) showNotice(`${MOST_OF_ONE} of one kind is the most for one order.`);
      else showNotice(`${quantity > 1 ? `${quantity} × ` : ''}${item.name} added`);
    }
  },
};
