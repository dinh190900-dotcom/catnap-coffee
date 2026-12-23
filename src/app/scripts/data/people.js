// What the app remembers for each member. The card itself is the one of the website, so it works in both.
import testAccounts from '../../../test-accounts.json';
import { store } from '../../../shared/storage.js';
import {
  addMember,
  currentMember,
  isMember,
  reloadMembers,
  signedInEmail,
  signIn,
  signOut,
  tidyEmail,
} from '../../../shop/scripts/members/members.js';
import { now } from '../clock.js';
import { startOfDay } from '../rules/days.js';
import { levelFor, pawsOf } from '../rules/levels.js';
import { readRecords } from './saved-records.js';
import { sampleHistory } from './sample-history.js';

export { isMember, tidyEmail };

export const APP_KEY = 'catnap-app-v1';

const emptyBasket = () => ({ lines: [], voucher: 'best' });

const newRecord = () => ({
  joined: now(),
  birthMonth: 0,
  orders: [],
  vouchers: [],
  /** { '2027-winter-Miso-photo': time } */
  done: {},
  place: { way: 'dinein', table: 0, tableDay: 0, collectAt: 0, street: '', phone: '', note: '' },
  basket: emptyBasket(),
});

let records = readRecords(APP_KEY, newRecord);
let guest = newRecord();

export const isGuest = () => !currentMember();

/** The record of the person who is signed in. A guest has one too, but it is not saved. */
export function me() {
  if (isGuest()) return guest;
  const email = signedInEmail();
  if (!records[email]) {
    records[email] = newRecord();
    if (email === testAccounts.member.email) Object.assign(records[email], sampleHistory(now()));
  }
  return records[email];
}

/** The name and the favourite cat on the card. */
export const myCard = () => currentMember() || { name: '', favouriteCat: '' };

export const myPaws = () => pawsOf(me().orders, now());
export const myLevel = () => levelFor(myPaws());

/** Changes the record and saves it. False when the phone could not keep it. */
export function change(update) {
  update(me());
  return isGuest() || store(APP_KEY, { records });
}

/** Yesterday's table is not today's. */
export function forgetOldTable() {
  const { table, tableDay } = me().place;
  if (table && tableDay !== startOfDay(now())) change(({ place }) => (place.table = 0));
}

export function enter(email) {
  const { basket, place } = guest;
  signIn(email);
  // What a guest chose is kept, beside what the member had left in the basket.
  if (basket.lines.length) {
    change((record) => {
      const isNew = ({ id, chosen }) =>
        !basket.lines.some(
          (line) => line.id === id && JSON.stringify(line.chosen) === JSON.stringify(chosen),
        );
      record.basket.lines = [...basket.lines, ...record.basket.lines.filter(isNew)];
      const address = place.street ? {} : { street: record.place.street, phone: record.place.phone };
      record.place = { ...place, ...address };
    });
  }
  guest = newRecord();
}

/** False when the phone could not keep the card. */
export function join({ email, name, favouriteCat, birthMonth }) {
  addMember(email, name, favouriteCat);
  enter(email);
  return change((record) => (record.birthMonth = birthMonth));
}

export function leave() {
  signOut();
  guest = newRecord();
}

/** Another tab changed something. */
export function reload() {
  reloadMembers();
  records = readRecords(APP_KEY, newRecord);
}

export const clearBasket = (record) => (record.basket = emptyBasket());
