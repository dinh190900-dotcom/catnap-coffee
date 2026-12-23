// The birthday drink and the drink of the month.
import { now } from '../clock.js';
import { levelFor, pawsOf } from '../rules/levels.js';
import { giftsDue } from '../rules/vouchers.js';
import { stepOf } from './orders.js';
import { change, isGuest, me } from './people.js';

/** Adds them when it is time. An order that can still be cancelled does not count for the level yet. */
export function collectGifts() {
  if (isGuest()) return;
  const orders = me().orders.filter((order) => stepOf(order) !== 'received');
  const gifts = giftsDue(me(), levelFor(pawsOf(orders, now())).level, now());
  if (gifts.length) change((record) => record.vouchers.push(...gifts));
}
