// The vouchers and their rules. A member can use each one once, and one for each order.
import { money } from '../../../shared/money.js';
import { isDecember } from '../../../shared/season.js';
import { deliveryFee } from '../content.js';
import { currentMember } from '../members/members.js';

export const VOUCHERS = {
  PURR10: {
    description: '10% off your items',
    discount: (itemsTotal) => Math.round(itemsTotal * 10) / 100,
  },
  NAPTIME: {
    description: 'Free delivery',
    freeDelivery: true,
  },
  XMAS5: {
    description: '$5 off from $30, this December',
    discount: () => 5,
    minimum: 30,
    decemberOnly: true,
  },
};

const inSeason = (code) => !VOUCHERS[code].decemberOnly || isDecember();

/** The codes that work this month, used or not. */
export const currentVouchers = () => Object.keys(VOUCHERS).filter(inSeason);

export const unusedVouchers = () =>
  currentVouchers().filter((code) => !currentMember().usedVouchers.includes(code));

/** Why a code cannot be used for items of this total. Empty when it can. */
export function voucherProblem(code, itemsTotal) {
  const voucher = VOUCHERS[code];
  if (!voucher) return 'We don’t know this code. Check the spelling.';
  if (!inSeason(code)) return 'This one only works in December.';
  if (currentMember().usedVouchers.includes(code)) return 'You have already used this voucher.';
  if (voucher.minimum && itemsTotal < voucher.minimum) {
    return `Add ${money(voucher.minimum - itemsTotal)} more to use ${code}.`;
  }
  if (voucher.freeDelivery && deliveryFee(itemsTotal) === 0) {
    return 'Delivery is already free, so keep this one for later.';
  }
  return '';
}
