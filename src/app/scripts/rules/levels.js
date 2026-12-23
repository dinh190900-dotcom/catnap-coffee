// The member's level. One dollar is one paw, counted over the last 12 months and never spent.
import rules from '../../rules.json';
import { addDays } from './days.js';

export const LEVELS = rules.levels;

export const pawsOf = (orders, now) =>
  orders
    .filter((order) => order.at > addDays(now, -365) && !order.cancelled)
    .reduce((sum, order) => sum + order.paws, 0);

/** { level, next, missing, share }: `share` is how far the member is on the way to the next level. */
export function levelFor(paws) {
  const index = LEVELS.findLastIndex((level) => paws >= level.from);
  const level = LEVELS[index];
  const next = LEVELS[index + 1] || null;
  return {
    level,
    next,
    missing: next ? next.from - paws : 0,
    share: next ? (paws - level.from) / (next.from - level.from) : 1,
  };
}

/** From which amount delivery is free. The owner's own limit counts when it is lower. 0 means never. */
export function freeDeliveryFrom(level, shopLimit) {
  const limits = [level.freeDeliveryFrom, shopLimit].filter(Boolean);
  return limits.length ? Math.min(...limits) : 0;
}

export const largeIsFree = (level, time) => level.largeDay === new Date(time).getDay();
