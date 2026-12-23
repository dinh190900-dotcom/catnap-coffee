// Placed orders. Nothing is sent in this practice app: the steps follow the clock, sped up.
import { shop } from '../../../shop/scripts/content.js';
import rules from '../../rules.json';
import { now } from '../clock.js';
import { collectTimes } from '../rules/days.js';
import { basketLines, basketSums, kitchen, linesLeftHere, voucherInUse } from './basket.js';
import { findItem, isOnSale } from './catalog.js';
import { change, clearBasket, me, myLevel } from './people.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** When each step begins, in seconds after the order. A real café would send these. */
const PRACTICE_STEPS = {
  dinein: { making: 12, done: 45 },
  takeaway: { making: 12, done: 45 },
  delivery: { making: 12, travelling: 35, done: 65 },
};

/** "5 Harbour Street, Riverton": a place after the comma that is not our town. */
const isElsewhere = (street) => {
  const place = street.split(',').at(-1).trim().toLowerCase();
  return street.includes(',') && /^[^\d]{3,}$/.test(place) && !place.includes(shop.town.toLowerCase());
};

const isPhone = (text) => /^[\d\s+()./-]*$/.test(text) && text.replace(/\D/g, '').length >= 7;

/** Why the order cannot be placed yet: '', 'closed', 'table', 'street', 'number', 'town' or 'phone'. */
export function orderProblem() {
  const { way, table, street, phone } = me().place;
  const { open } = kitchen();
  if (way === 'takeaway') return collectTimes(now(), shop.hours).length || open ? '' : 'closed';
  if (!open) return 'closed';
  if (way === 'dinein') return table ? '' : 'table';
  if (!street.trim()) return 'street';
  if (!/\d/.test(street)) return 'number';
  if (isElsewhere(street)) return 'town';
  return !phone.trim() || isPhone(phone) ? '' : 'phone';
}

/** The time that we promise. */
export function readyAt() {
  const { way, collectAt } = me().place;
  if (way === 'takeaway') {
    const times = collectTimes(now(), shop.hours);
    if (times.includes(collectAt)) return collectAt;
    if (!kitchen().open) return times[0];
  }
  return now() + rules.minutes[way] * MINUTE;
}

export function placeOrder() {
  const sums = basketSums();
  const voucher = voucherInUse();
  const { way, table, street, phone, note } = me().place;
  const time = now();
  const ready = readyAt();
  const order = {
    id: `${time}`,
    at: time,
    ready,
    /** The kitchen starts later when the order is for later. */
    starts: Math.max(time, ready - 2 * rules.minutes[way] * MINUTE),
    way,
    ...(way === 'dinein' && { table }),
    ...(way === 'delivery' && { street: street.trim(), phone, note }),
    lines: basketLines().map((line, index) => ({ ...line, each: sums.each[index] })),
    items: sums.items,
    nap: sums.nap,
    voucher: voucher && { id: voucher.id, from: voucher.from, off: sums.voucher },
    fee: sums.fee,
    total: sums.total,
    paws: sums.paws,
  };
  const left = linesLeftHere();
  const before = myLevel().level;
  const saved = change((record) => {
    record.orders.unshift(order);
    if (voucher) record.vouchers.find(({ id }) => id === voucher.id).used = order.id;
    clearBasket(record);
    record.basket.lines = left; // what could not travel waits for a visit
    record.place.note = '';
    record.place.collectAt = 0; // the next order starts from the soonest time again
  });
  const after = myLevel().level;
  if (after !== before) change(() => (order.newLevel = after.id));
  return { order, saved };
}

export const findOrder = (id) => me().orders.find((order) => order.id === id);

/** 'received', 'making', 'travelling', 'done' or 'cancelled' */
export function stepOf(order) {
  if (order.cancelled) return 'cancelled';
  if (!order.starts) return 'done';
  const seconds = (now() - order.starts) / SECOND;
  const { making, travelling = Infinity, done } = PRACTICE_STEPS[order.way];
  if (seconds >= done) return 'done';
  if (seconds >= travelling) return 'travelling';
  return seconds >= making ? 'making' : 'received';
}

/** How long it has been in the making, and how long that takes. */
export function secondsMaking(order) {
  const { making, travelling, done } = PRACTICE_STEPS[order.way];
  return {
    passed: Math.max(0, (now() - order.starts) / SECOND - making),
    all: (travelling || done) - making,
  };
}

/** Orders that are not finished, newest first. */
export const openOrders = () => me().orders.filter((order) => !['done', 'cancelled'].includes(stepOf(order)));

/** Possible until we begin. The voucher comes back, and the paws go. */
export function cancelOrder(order) {
  if (stepOf(order) !== 'received') return false;
  change((record) => {
    order.cancelled = true;
    const voucher = record.vouchers.find(({ used }) => used === order.id);
    if (voucher) voucher.used = null;
  });
  return true;
}

export function undoCancel(order) {
  change((record) => {
    delete order.cancelled;
    const voucher = record.vouchers.find(({ id }) => id === order.voucher?.id);
    if (voucher) voucher.used = order.id;
  });
}

const signature = (order) =>
  order.lines
    .map((line) => `${line.id}|${Object.values(line.chosen).join('|')}|${line.quantity}`)
    .sort()
    .join('+');

/** What was ordered most often lately, or the last order: { lines, isUsual, missing }, or null. */
export function usualOrder() {
  const recent = me()
    .orders.filter((order) => !order.cancelled)
    .slice(0, 12);
  if (!recent.length) return null;
  const counts = new Map();
  for (const order of recent) counts.set(signature(order), (counts.get(signature(order)) || 0) + 1);
  const best = recent.toSorted((a, b) => counts.get(signature(b)) - counts.get(signature(a)))[0];
  const { level } = myLevel();
  const canHave = (line) => findItem(line.id) && isOnSale(line.id, level, now());
  const lines = best.lines.filter(canHave).map(({ id, chosen, quantity }) => ({ id, chosen, quantity }));
  if (!lines.length) return null;
  return { lines, isUsual: counts.get(signature(best)) > 1, isShort: lines.length < best.lines.length };
}
