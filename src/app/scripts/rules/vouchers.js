// Vouchers: where they come from, what they are worth, and when they work.
// A voucher is { id, from, off or free, ends, used }. `free` is 'drink' or the id of a dish.
import rules from '../../rules.json';
import { money, roundToCents } from '../../../shared/money.js';
import { addDays, seasonEnds, seasonKey } from './days.js';

export const taskVoucherId = (catId, taskId, now) => `${seasonKey(now)}-${catId}-${taskId}`;

/** It lasts until the season ends, and never less than 30 days. */
export const newVoucher = (id, from, gift, now) => ({
  id,
  from,
  ...(gift.off ? { off: gift.off } : { free: gift.free }),
  ends: Math.max(seasonEnds(now) - 1, addDays(now, rules.voucherDaysAtLeast)),
  used: null,
});

/** The gifts that come by themselves: the birthday drink and the monthly drink of the highest level. */
export function giftsDue({ birthMonth, vouchers, joined }, level, now) {
  const date = new Date(now);
  const [year, month] = [date.getFullYear(), date.getMonth()];
  const ends = new Date(year, month + 1, 1).getTime() - 1;
  const gifts = [];
  if (birthMonth === month + 1) gifts.push({ id: `birthday-${year}`, from: 'Happy birthday' });
  if (level.monthlyDrink) gifts.push({ id: `month-${year}-${month + 1}`, from: 'Your drink of the month' });
  return joined > now
    ? []
    : gifts
        .filter(({ id }) => !vouchers.some((voucher) => voucher.id === id))
        .map((gift) => ({ ...gift, free: 'drink', ends, used: null }));
}

export const isUsable = (voucher, now) => !voucher.used && voucher.ends > now;

/** The dearest drink, or the dish that the voucher is for. */
function freeLine(voucher, lines) {
  const fits = lines.filter((line) => (voucher.free === 'drink' ? line.isDrink : line.id === voucher.free));
  return fits.sort((a, b) => b.each - a.each)[0];
}

/**
 * What a voucher takes off, or why it does not work yet: { off, problem }.
 * `lines` are priced: { id, isDrink, each, quantity }, after the nap hour. `items` is the sum before it.
 */
export function voucherValue(voucher, lines, nameOf, items) {
  if (voucher.off) {
    const missing = rules.offFrom - items;
    return missing > 0
      ? { off: 0, problem: `Add ${money(roundToCents(missing))} more to use it` }
      : { off: voucher.off, problem: '' };
  }
  const line = freeLine(voucher, lines);
  if (!line)
    return {
      off: 0,
      problem: `Add ${voucher.free === 'drink' ? 'a drink' : nameOf(voucher.free)} to use it`,
    };
  return { off: Math.min(line.each, rules.freeDrinkUpTo), problem: '' };
}
