// Prices as people type them: 4.50, 4,50 or $4.50.
import { create } from '../../../shared/dom.js';

const PRICE = /^\d+(\.\d{1,2})?$/;
export const MAX_PRICE = 9999;

/** NaN stands for "not a price". The checks turn it into a message. */
export function parsePrice(typed) {
  const text = typed
    .trim()
    .replace(/^\$\s*/, '')
    .replace(',', '.');
  return PRICE.test(text) ? Number(text) : NaN;
}

function formatPrice(value, canBeZero) {
  if (!Number.isFinite(value) || (!value && !canBeZero)) return '';
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export const isPrice = (value, { canBeZero = false } = {}) =>
  value >= (canBeZero ? 0 : 0.01) && value <= MAX_PRICE;

export const priceInput = (value, onChange, { canBeZero = false } = {}) =>
  create('input', {
    className: 'input',
    inputMode: 'decimal',
    autocomplete: 'off',
    value: formatPrice(value, canBeZero),
    on: { input: (event) => onChange(parsePrice(event.target.value)) },
  });
