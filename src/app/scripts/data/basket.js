// The basket, and what it costs right now.
import { shop } from '../../../shop/scripts/content.js';
import { now } from '../clock.js';
import rules from '../../rules.json';
import { collectTimes, kitchenAt } from '../rules/days.js';
import { roundToCents } from '../../../shared/money.js';
import { priceBasket } from '../rules/prices.js';
import { isUsable } from '../rules/vouchers.js';
import { findItem, isOnSale, nameOf } from './catalog.js';
import { change, me, myLevel } from './people.js';

export const MOST_OF_ONE = 20;

const keyOf = ({ id, chosen }) => `${id}|${Object.values(chosen).join('|')}`;

const travels = (line) => me().place.way === 'dinein' || !findItem(line.id).dineInOnly;

const onSale = (line) => Boolean(findItem(line.id)) && isOnSale(line.id, myLevel().level, now());

/** The lines that can be ordered. A drink that left the menu since the last visit is left out. */
export const basketLines = () => me().basket.lines.filter((line) => onSale(line) && travels(line));

/** Lines that stay behind, because they cannot travel. */
export const linesLeftHere = () => me().basket.lines.filter((line) => onSale(line) && !travels(line));

export const countItems = () => basketLines().reduce((sum, line) => sum + line.quantity, 0);

/** False when there were more than we make for one order. */
export function addToBasket(id, chosen, quantity = 1) {
  let isFull = false;
  change(({ basket }) => {
    const same = basket.lines.find((line) => keyOf(line) === keyOf({ id, chosen }));
    const sum = (same?.quantity || 0) + quantity;
    isFull = sum > MOST_OF_ONE;
    if (same) same.quantity = Math.min(MOST_OF_ONE, sum);
    else basket.lines.push({ id, chosen, quantity });
  });
  return !isFull;
}

/** The line may be a copy from before another tab changed the basket, so it is found by what it is. */
const positionOf = (line, lines) => lines.findIndex((other) => keyOf(other) === keyOf(line));

/** Changes a line, and joins it with another one that has become the same. */
export function replaceLine(line, { chosen, quantity }) {
  change(({ basket }) => {
    const at = positionOf(line, basket.lines);
    if (at < 0) {
      basket.lines.push({ id: line.id, chosen, quantity });
      return;
    }
    const same = basket.lines.find(
      (other, index) => index !== at && keyOf(other) === keyOf({ id: line.id, chosen }),
    );
    if (same) {
      same.quantity = Math.min(MOST_OF_ONE, same.quantity + quantity);
      basket.lines.splice(at, 1);
    } else basket.lines[at] = { id: line.id, chosen, quantity };
  });
}

export function setQuantity(line, quantity) {
  change(({ basket }) => {
    const at = positionOf(line, basket.lines);
    if (at < 0) return;
    if (quantity < 1) basket.lines.splice(at, 1);
    else basket.lines[at].quantity = Math.min(MOST_OF_ONE, quantity);
  });
}

/** Whether we still take an order for the way that was chosen: { open, next }. */
export const kitchen = () => kitchenAt(now(), shop.hours, rules.minutes[me().place.way]);

/** The day and hour that count for the price: now, or the time to collect it. */
export function madeAt() {
  const { way, collectAt } = me().place;
  if (way !== 'takeaway') return now();
  const times = collectTimes(now(), shop.hours);
  if (times.includes(collectAt)) return collectAt;
  return kitchen().open ? now() : (times[0] ?? now());
}

const priceWith = (voucher, lines = basketLines()) =>
  priceBasket({
    lines: lines.map((line) => ({ ...line, item: findItem(line.id) })),
    way: me().place.way,
    time: madeAt(),
    level: myLevel().level,
    voucher,
    shop,
    nameOf,
  });

export const usableVouchers = () => me().vouchers.filter((voucher) => isUsable(voucher, now()));

/** Every voucher with what it would take off, the best one first and then the one that ends first. */
export const vouchersForBasket = () =>
  usableVouchers()
    .map((voucher) => {
      const sums = priceWith(voucher);
      return { voucher, off: sums.voucher, problem: sums.voucherProblem };
    })
    .sort((a, b) => b.off - a.off || a.voucher.ends - b.voucher.ends);

/**
 * The voucher in use: the one that was chosen while it works, else the most dollars off.
 * Something free is never spent without asking.
 */
export function voucherInUse() {
  const { voucher: wanted } = me().basket;
  if (wanted === 'none') return null;
  const list = vouchersForBasket().filter(({ off }) => off > 0);
  return (
    (list.find(({ voucher }) => voucher.id === wanted) || list.find(({ voucher }) => voucher.off))?.voucher ??
    null
  );
}

/** True when the member chose a voucher that does not fit this basket any more. */
export function chosenVoucherWaits() {
  const { voucher: wanted } = me().basket;
  return vouchersForBasket().find(({ voucher, off }) => voucher.id === wanted && !off) ?? null;
}

export const basketSums = () => priceWith(voucherInUse());

/** What these lines cost now, without a voucher or delivery. */
export function costOf(lines) {
  const { items, nap } = priceWith(null, lines);
  return roundToCents(items - nap);
}

/** One more thing that makes the whole order cheaper, because delivery becomes free. */
export function cheaperWith() {
  const sums = basketSums();
  if (!sums.untilFreeDelivery) return null;
  const options = ['plate', 'croissant', 'cake', 'toast']
    .map(findItem)
    .filter((item) => item && item.price >= sums.untilFreeDelivery)
    .map((item) => {
      const lines = [...basketLines(), { id: item.id, chosen: {}, quantity: 1 }];
      return { item, total: priceWith(voucherInUse(), lines).total };
    })
    .filter(({ total }) => total < sums.total)
    .sort((a, b) => a.total - b.total);
  return options[0] ?? null;
}
