// What is in the basket, and what it costs. Nothing here touches the page.
import { money, roundToCents } from '../../../shared/money.js';
import { readStored, store } from '../../../shared/storage.js';
import { deliveryFee, findProduct, optionGroups, unitPrice } from '../content.js';
import { currentMember } from '../members/members.js';
import { VOUCHERS, voucherProblem } from './vouchers.js';

export const BASKET_KEY = 'catnap-basket-v2';
export const MAX_EACH = 10;

/**
 * { lines: [{ productId, options: ['500 g', 'Ground'], quantity, price }], voucher: 'PURR10' or '' }
 * `price` is what the customer saw for one, so that we can tell them when it changes.
 */
let basket = { lines: [], voucher: '' };

/** Lines from a newer tab that this page does not know, such as a new product. They stay saved, but do not show. */
let unknownLines = [];
let notice = '';

const priceNow = ({ productId, options }) => unitPrice(findProduct(productId), options);

function isStillSold(line) {
  const { productId, options, quantity } = line || {};
  const product = findProduct(productId);
  if (!product || !(quantity > 0 && quantity <= MAX_EACH) || !Array.isArray(options)) return false;
  const groups = optionGroups(product);
  return options.length === groups.length && groups.every((group, i) => group.names.includes(options[i]));
}

/** Gives every line today's price. Returns a sentence about those that changed. */
function updatePrices(lines) {
  const changed = new Set();
  for (const line of lines) {
    const price = priceNow(line);
    if (line.price !== undefined && line.price !== price) {
      const name = [findProduct(line.productId).name, line.options[0]].filter(Boolean).join(', ');
      changed.add(`${name} is now ${money(price)}.`);
    }
    line.price = price;
  }
  return changed.size ? `A price has changed. ${[...changed].join(' ')}` : '';
}

/**
 * Reads the basket again. The customer gets a notice about things that the shop no longer sells,
 * and about new prices. Another open tab may know newer products and prices, so its changes give no
 * notice, and nothing of it is thrown away.
 */
export function reloadBasket({ fromOtherTab = false } = {}) {
  const saved = readStored(BASKET_KEY);
  const savedLines = Array.isArray(saved?.lines) ? saved.lines : [];
  basket = {
    lines: savedLines.filter(isStillSold),
    voucher: Object.hasOwn(VOUCHERS, saved?.voucher) ? saved.voucher : '',
  };
  const priceNotice = updatePrices(basket.lines);
  if (fromOtherTab) {
    unknownLines = savedLines.filter((line) => !isStillSold(line));
    return;
  }
  if (basket.lines.length < savedLines.length) {
    addNotice('We took out something that we no longer sell that way.');
  }
  addNotice(priceNotice);
}

export const saveBasket = () => store(BASKET_KEY, { ...basket, lines: [...basket.lines, ...unknownLines] });

export const lines = () => basket.lines;
export const voucher = () => basket.voucher;
export const itemCount = () => basket.lines.reduce((count, line) => count + line.quantity, 0);
export const lineTotal = (line) => line.quantity * priceNow(line);

/** Something the customer must be told the next time the basket opens. */
export const currentNotice = () => notice;
export const addNotice = (text) => (notice = [notice, text].filter(Boolean).join(' '));
export const clearNotice = () => (notice = '');

export function totals() {
  const items = roundToCents(basket.lines.reduce((sum, line) => sum + lineTotal(line), 0));
  const used = VOUCHERS[basket.voucher];
  const discount = used?.discount ? Math.min(items, used.discount(items)) : 0;
  const delivery = used?.freeDelivery ? 0 : deliveryFee(items);
  return { items, discount, delivery, total: roundToCents(items + delivery - discount) };
}

/** How many of a product are in the basket, in all its sizes and colours together. */
const countOf = (productId) =>
  basket.lines
    .filter((line) => line.productId === productId)
    .reduce((count, line) => count + line.quantity, 0);

/** The most that one line can have, with the other lines of the same product as they are. */
export const mostFor = (line) => Math.max(line.quantity, MAX_EACH - countOf(line.productId) + line.quantity);

/** Adds to the basket. Returns 0, or how many are already there when it would be too many. */
export function addToBasket(productId, options, quantity) {
  const alreadyThere = countOf(productId);
  if (alreadyThere + quantity > MAX_EACH) return alreadyThere;
  const same = basket.lines.find(
    (line) => line.productId === productId && line.options.join() === options.join(),
  );
  if (same) same.quantity += quantity;
  else {
    const line = { productId, options: [...options], quantity };
    basket.lines.push({ ...line, price: priceNow(line) });
  }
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
  const before = { basket, unknownLines };
  unknownLines = [];
  basket = { lines: [], voucher: '' };
  saveBasket();
  return before;
}

export function restoreBasket(before) {
  ({ basket, unknownLines } = before);
  saveBasket();
}

/** After an order. Things that this page could not show were not ordered, so they stay. */
export function takeOutOrdered() {
  basket = { lines: [], voucher: '' };
  notice = '';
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

/** Why a code does not work for this basket now. Empty when it does. */
export const problemNow = (code) => voucherProblem(code, totals().items);

/**
 * Takes the voucher off when it no longer fits, such as after removing an item.
 * Returns its code when the customer should hear about it.
 */
export function dropUnfitVoucher() {
  const code = basket.voucher;
  if (!code) return '';
  const member = currentMember();
  if (member && !problemNow(code)) return '';
  basket.voucher = '';
  return member && basket.lines.length ? code : '';
}
