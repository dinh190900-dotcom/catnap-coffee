// The test member has been here before, so that the card and the room are not empty.
import { addDays, seasonKey } from '../rules/days.js';
import { newVoucher, taskVoucherId } from '../rules/vouchers.js';

const LATTE = {
  id: 'latte',
  chosen: { size: 'Regular', milk: 'Oat milk' },
  quantity: 1,
  each: 5.1,
};
const CROISSANT = { id: 'croissant', chosen: {}, quantity: 1, each: 3.75 };
const BEANS = { id: 'beans', chosen: { choice: '500 g', extra: 'Ground' }, quantity: 1, each: 26 };

const visit = (now, days, lines) => {
  const items = lines.reduce((sum, line) => sum + line.each * line.quantity, 0);
  return {
    id: `sample-${days}`,
    at: addDays(now, -days),
    way: 'dinein',
    table: 7,
    lines,
    items,
    total: items,
    nap: 0,
    fee: 0,
    voucher: null,
    paws: Math.floor(items),
  };
};

export function sampleHistory(now) {
  const usual = [LATTE, CROISSANT];
  const orders = [
    ...[4, 11, 18, 27, 39, 52, 66, 81, 95, 120, 141].map((days) => visit(now, days, usual)),
    ...[33, 74, 130].map((days) => visit(now, days, [BEANS])),
  ].sort((a, b) => b.at - a.at);
  const voucher = (cat, task, from, gift, days) =>
    newVoucher(taskVoucherId(cat, task, now), from, gift, addDays(now, -days));
  return {
    joined: addDays(now, -170),
    birthMonth: 6,
    orders,
    vouchers: [
      voucher('Peach', 'photo', 'Peach’s photo', { off: 1 }, 11),
      voucher('Peach', 'cat', 'Peach slept on your lap', { free: 'drink' }, 4),
      { ...voucher('Bean', 'photo', 'Bean’s photo', { off: 1 }, 18), used: orders[1].id },
    ],
    done: {
      [`${seasonKey(now)}-Peach-photo`]: addDays(now, -11),
      [`${seasonKey(now)}-Peach-cat`]: addDays(now, -4),
      [`${seasonKey(now)}-Bean-photo`]: addDays(now, -18),
    },
  };
}
