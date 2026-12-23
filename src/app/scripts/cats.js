// What each cat has done with the member, and the tasks that are open.
import rules from '../rules.json';
import { cats } from '../../shop/scripts/content.js';
import { now } from './clock.js';
import { startOfDay, seasonKey } from './rules/days.js';
import { stepOf } from './data/orders.js';
import { change, isGuest, me } from './data/people.js';
import { newVoucher, taskVoucherId } from './rules/vouchers.js';

export { cats };

/** The owner can rename a cat. Tasks belong to its drawing, so a new cat keeps the old one's place. */
const tasksOf = (cat) => rules.tasks[cat.art] || rules.tasks.Miso;

export const photoTask = (cat) => tasksOf(cat).find(({ id }) => id === 'photo');
export const catTask = (cat) => tasksOf(cat).find(({ id }) => id === 'cat');

/** The newest time that this cat did it, in any season, or 0. */
const lastTime = (cat, taskId) =>
  Math.max(
    0,
    ...Object.entries(me().done)
      .filter(([key]) => key.endsWith(`-${cat.id}-${taskId}`))
      .map(([, time]) => time),
  );

export const isDone = (cat, taskId) => Boolean(me().done[taskVoucherId(cat.id, taskId, now())]);

/** A cat that came down once stays: friends do not leave with the season. */
export const isAsleepBeside = (cat) => lastTime(cat, 'cat') > 0;
export const isNear = (cat) => isAsleepBeside(cat) || lastTime(cat, 'photo') > 0;

export const nearCats = () => cats.filter(isNear);
export const farCats = () => cats.filter((cat) => !isNear(cat));

/** The latest thing that happened: { cat, taskId }, or null. */
export function latestMoment() {
  const moments = cats.flatMap((cat) =>
    ['photo', 'cat'].map((taskId) => ({ cat, taskId, time: lastTime(cat, taskId) })),
  );
  const latest = moments.sort((a, b) => b.time - a.time)[0];
  return latest?.time ? latest : null;
}

export const photosDone = () => cats.filter((cat) => isDone(cat, 'photo')).length;

const visitsToday = () =>
  me().orders.filter((order) => order.way === 'dinein' && !order.cancelled && order.at >= startOfDay(now()));

/** Tasks open once we make an order for a table: 'guest', 'away', 'soon', 'photo taken' or ''. */
export function whyNotNow(taskId) {
  if (isGuest()) return 'guest';
  const orders = visitsToday();
  if (!orders.length) return 'away';
  const visits = orders.filter((order) => stepOf(order) !== 'received'); // it can still be cancelled
  if (!visits.length) return 'soon';
  if (taskId === 'photo' && visits.every((order) => order.photo)) return 'photo taken';
  return '';
}

/** The barista's code for today. A real café would make a new one for every guest, on its server. */
export function baristaCode(cat) {
  const seed = Math.floor(startOfDay(now()) / 1000) + cats.indexOf(cat) * 7919;
  return String(1000 + (seed % 8999));
}

/** Marks a task as done, and gives the voucher. Returns the new vouchers. */
export function finishTask(cat, taskId) {
  const key = taskVoucherId(cat.id, taskId, now());
  if (me().done[key]) return [];
  const task = taskId === 'photo' ? photoTask(cat) : catTask(cat);
  const from = taskId === 'photo' ? `${cat.name}’s photo` : `${cat.name} ${task.done}`;
  const vouchers = [newVoucher(key, from, task, now())];
  change((record) => {
    record.done[key] = now();
    if (taskId === 'photo')
      visitsToday().find((order) => !order.photo && stepOf(order) !== 'received').photo = cat.id;
  });
  if (taskId === 'photo' && photosDone() === cats.length) {
    vouchers.push(newVoucher(`${seasonKey(now())}-all`, 'All the photos', rules.allPhotos, now()));
  }
  change((record) => record.vouchers.unshift(...vouchers));
  return vouchers;
}
