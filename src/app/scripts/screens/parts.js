// Pieces that several screens share.
import { money } from '../../../shared/money.js';
import { icon } from '../art.js';
import { dayMonth } from '../clock.js';
import { nameOf } from '../data/catalog.js';
import { html } from '../html.js';

/** 'Free drink', 'Free baked cheesecake' or '$1 off' */
export function voucherTitle(voucher) {
  if (voucher.off) return `${money(voucher.off)} off`;
  return `Free ${voucher.free === 'drink' ? 'drink' : nameOf(voucher.free).toLowerCase()}`;
}

export const untilText = (voucher) => `until ${dayMonth(voucher.ends)}`;

export const backBar = (title, fallback, extra = '') => html`
  <header class="bar">
    <button class="round" type="button" data-do="back" data-value="${fallback}" aria-label="Back">
      ${icon('back')}
    </button>
    <h1>${title}</h1>
    ${extra}
  </header>
`;

export const stepper = (quantity, { remove = false } = {}) => html`
  <div class="stepper">
    <button
      type="button"
      data-do="draft-quantity"
      data-value="-1"
      aria-label="${quantity === 1 && remove ? 'Remove' : 'One less'}"
      ${quantity === 1 && !remove ? 'disabled' : ''}
    >
      ${icon('minus')}
    </button>
    <b aria-live="polite">${quantity}</b>
    <button type="button" data-do="draft-quantity" data-value="1" aria-label="One more">
      ${icon('plus')}
    </button>
  </div>
`;

/** One choice of several, as radio buttons in one row. `items` are [value, text]. */
export const segments = (name, title, items, chosen) => html`
  <fieldset class="choice">
    <legend>${title}</legend>
    <div class="segments">
      ${items.map(
        ([value, text]) => html`
          <label>
            <input
              type="radio"
              name="${name}"
              value="${value}"
              data-change="draft-choice"
              ${value === chosen ? 'checked' : ''}
            />
            <span>${text}</span>
          </label>
        `,
      )}
    </div>
  </fieldset>
`;
