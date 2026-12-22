// What is in the basket, and what it costs. Nothing here touches the page.
import { roundToCents } from '../../../shared/money.js';
import { readStored, store } from '../../../shared/storage.js';
import { deliveryFee, findProduct, optionGroups, unitPrice } from '../content.js';
import { currentMember } from '../members/members.js';
import { VOUCHERS, voucherProblem } from './vouchers.js';

export const BASKET_KEY = 'catnap-basket-v2';
export const MAX_EACH = 10;

/** { lines: [{ productId, options: ['500 g', 'Ground'], quantity }], voucher: 'PURR10' or '' } */
let basket = { lines: [], voucher: '' };
let notice = '';

function isStillSold({ productId, options, quantity } = {}) {
  const product = findProduct(productId);
  if (!product || !(quantity > 0 && quantity <= MAX_EACH) || !Array.isArray(options)) return false;
  const groups = optionGroups(product);
  return options.length === groups.length && groups.every((group, i) => group.names.includes(options[i]));
}

/** Reads the basket again. Things that the shop no longer sells are left out, with a notice. */
export function reloadBasket() {
  const saved = readStored(BASKET_KEY);
  const savedLines = Array.isArray(saved?.lines) ? saved.lines : [];
  basket = { lines: savedLines.filter(isStillSold), voucher: String(saved?.voucher || '') };
  if (basket.lines.length < savedLines.length) {
    notice = 'We took out something that we no longer sell that way.';
  }
}

export const saveBasket = () => store(BASKET_KEY, basket);

export const lines = () => basket.lines;
export const voucher = () => basket.voucher;
export const itemCount = () => basket.lines.reduce((count, line) => count + line.quantity, 0);
export const lineTotal = (line) => line.quantity * unitPrice(findProduct(line.productId), line.options);

/** Something the customer must be told the next time the basket opens. */
export const currentNotice = () => notice;
export const setNotice = (text) => (notice = text);

export function totals() {
  const items = roundToCents(basket.lines.reduce((sum, line) => sum + lineTotal(line), 0));
  const used = VOUCHERS[basket.voucher];
  const discount = used?.discount ? Math.min(items, used.discount(items)) : 0;
  const delivery = used?.freeDelivery ? 0 : deliveryFee(items);
  return { items, discount, delivery, total: roundToCents(items + delivery - discount) };
}

/** Adds to the basket. Returns 0, or how many are already there when it would be too many. */
export function addToBasket(productId, options, quantity) {
  const same = basket.lines.find(
    (line) => line.productId === productId && line.options.join() === options.join(),
  );
  if (same && same.quantity + quantity > MAX_EACH) return same.quantity;
  if (same) same.quantity += quantity;
  else basket.lines.push({ productId, options: [...options], quantity });
  saveBasket();
  return 0;
}

export function setQuantity(line, quantity) {
  line.quantity = quantity;
  saveBasket();
}

export function removeLine(line) {
  basket.lines = basket.lines.filter((other) => other !== line);
  saveBasket();
}

/** Empties the basket and returns what was in it, for "Put everything back". */
export function emptyBasket() {
  const before = basket;
  basket = { lines: [], voucher: '' };
  saveBasket();
  return before;
}

export function restoreBasket(before) {
  basket = before;
  saveBasket();
}

export function removeVoucher() {
  basket.voucher = '';
  saveBasket();
}

/** Uses a code. Returns what is wrong with it, or nothing. */
export function applyVoucher(typed) {
  const code = typed.trim().toUpperCase();
  const problem = code ? voucherProblem(code, totals().items) : 'Type a code, or choose one below.';
  if (!problem) {
    basket.voucher = code;
    saveBasket();
  }
  return problem;
}

/**
 * Takes the voucher off when it no longer fits, such as after removing an item.
 * Returns the reason when the customer should hear it.
 */
export function dropUnfitVoucher() {
  const code = basket.voucher;
  if (!code) return '';
  const member = currentMember();
  const problem = member && voucherProblem(code, totals().items);
  if (member && !problem) return '';
  basket.voucher = '';
  return member && basket.lines.length ? `${code} was taken off. ${problem}` : '';
}
