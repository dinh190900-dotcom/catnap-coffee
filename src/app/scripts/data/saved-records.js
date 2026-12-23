// Reads what an earlier visit saved. Damaged parts are left out, so that they never stop the app.
import { readStored } from '../../../shared/storage.js';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const listOf = (value, isGood) =>
  Array.isArray(value) ? value.filter((one) => isObject(one) && isGood(one)) : [];
const isNumber = Number.isFinite;

const isLine = ({ id, chosen, quantity }) =>
  typeof id === 'string' && isObject(chosen) && Number.isInteger(quantity) && quantity > 0;

const isOrder = ({ id, at, way, lines, total, paws }) =>
  typeof id === 'string' &&
  ['dinein', 'takeaway', 'delivery'].includes(way) &&
  [at, total, paws].every(isNumber) &&
  Array.isArray(lines) &&
  lines.every((line) => isObject(line) && isLine(line) && isNumber(line.each));

const isVoucher = ({ id, from, ends, off, free }) =>
  [id, from].every((text) => typeof text === 'string') && isNumber(ends) && Boolean(isNumber(off) || free);

/** Keeps each value of `saved` that has the same type as in `fresh`. */
const sameTypes = (fresh, saved) =>
  Object.fromEntries(
    Object.entries({ ...fresh, ...(isObject(saved) && saved) }).map(([key, value]) =>
      key in fresh && typeof value !== typeof fresh[key] ? [key, fresh[key]] : [key, value],
    ),
  );

function repaired(saved, fresh) {
  const place = sameTypes(fresh.place, saved.place);
  if (!['dinein', 'takeaway', 'delivery'].includes(place.way)) place.way = fresh.place.way;
  const done = Object.entries(isObject(saved.done) ? saved.done : {}).filter(([, time]) => isNumber(time));
  return {
    joined: isNumber(saved.joined) ? saved.joined : fresh.joined,
    birthMonth: isNumber(saved.birthMonth) ? saved.birthMonth : 0,
    orders: listOf(saved.orders, isOrder),
    vouchers: listOf(saved.vouchers, isVoucher),
    done: Object.fromEntries(done),
    place,
    basket: {
      lines: listOf(saved.basket?.lines, isLine),
      voucher: typeof saved.basket?.voucher === 'string' ? saved.basket.voucher : fresh.basket.voucher,
    },
  };
}

/** The records of all members on this phone: { email: record }. */
export function readRecords(key, newRecord) {
  const saved = readStored(key)?.records;
  if (!isObject(saved)) return {};
  const good = Object.entries(saved).filter(([, record]) => isObject(record));
  return Object.fromEntries(good.map(([email, record]) => [email, repaired(record, newRecord())]));
}
