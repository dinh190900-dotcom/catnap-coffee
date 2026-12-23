// What a basket costs. Every sum on the screens comes from here.
import rules from '../../rules.json';
import { roundToCents } from '../../../shared/money.js';
import { isNapHour } from './days.js';
import { freeDeliveryFrom, largeIsFree } from './levels.js';
import { voucherValue } from './vouchers.js';

/** The price of one: its own price and its choices. A free larger size costs as much as a regular one. */
export function priceOfOne(item, chosen, { level, time }) {
  const extras = item.groups.reduce((sum, group) => {
    const [, extra] = group.items.find(([name]) => name === chosen[group.id]) || group.items[0];
    if (group.id === 'size' && item.isDrink && largeIsFree(level, time)) return sum;
    return sum + extra;
  }, 0);
  return roundToCents(item.price + extras);
}

/**
 * order: { lines: [{ item, chosen, quantity }], way, time, level, voucher, shop, nameOf }
 * `time` is when the order is made for the guest: now, or the time to collect it.
 */
export function priceBasket({ lines, way, time, level, voucher, shop, nameOf }) {
  const priced = lines.map(({ item, chosen, quantity }) => ({
    id: item.id,
    isDrink: item.isDrink,
    each: priceOfOne(item, chosen, { level, time }),
    quantity,
  }));
  const items = roundToCents(priced.reduce((sum, line) => sum + line.each * line.quantity, 0));

  const napping = way === 'dinein' && isNapHour(time);
  // Rounded for each drink, so that a free drink takes off exactly what it costs.
  const napOf = ({ each, isDrink }) =>
    napping && isDrink ? roundToCents((each * rules.napHour.percent) / 100) : 0;
  const nap = roundToCents(priced.reduce((sum, line) => sum + napOf(line) * line.quantity, 0));
  const afterNap = priced.map((line) => ({ ...line, each: roundToCents(line.each - napOf(line)) }));
  const { off, problem } = voucher ? voucherValue(voucher, afterNap, nameOf, items) : { off: 0, problem: '' };

  const freeFrom = freeDeliveryFrom(level, shop.freeFrom);
  const deliveryIsFree = !shop.fee || (freeFrom > 0 && items >= freeFrom);
  const fee = way !== 'delivery' || !lines.length || deliveryIsFree ? 0 : shop.fee;
  const goods = Math.max(0, roundToCents(items - nap - off));
  return {
    each: priced.map((line) => line.each),
    items,
    nap,
    voucher: roundToCents(items - nap - goods),
    voucherProblem: problem,
    fee,
    untilFreeDelivery: fee && freeFrom ? roundToCents(freeFrom - items) : 0,
    total: roundToCents(goods + fee),
    paws: Math.floor(goods),
  };
}
