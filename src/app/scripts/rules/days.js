// Days, seasons and opening hours. The café's time is the time on the phone.
import rules from '../../rules.json';

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SEASONS = ['winter', 'spring', 'summer', 'autumn'];
const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

export const addDays = (time, days) => {
  const date = new Date(time);
  date.setDate(date.getDate() + days);
  return date.getTime();
};

export const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);

/** '2026-winter'. December belongs to the winter of the year that follows. */
export function seasonKey(time) {
  const date = new Date(time);
  const month = date.getMonth();
  return `${date.getFullYear() + (month === 11 ? 1 : 0)}-${SEASONS[Math.floor(((month + 1) % 12) / 3)]}`;
}

/** The first moment of the next season. */
export function seasonEnds(time) {
  const date = new Date(time);
  const next = (Math.floor((date.getMonth() + 1) / 3) + 1) * 3 - 1;
  return new Date(date.getFullYear(), next, 1).getTime();
}

/** Which days a row such as "Monday to Friday" or "Saturday, Sunday" is about. */
function daysIn(text) {
  const found = [...text.toLowerCase().matchAll(/(sun|mon|tue|wed|thu|fri|sat)[a-z]*/g)].map((match) =>
    DAY_NAMES.findIndex((name) => name.startsWith(match[1])),
  );
  if (/every ?day|daily/i.test(text)) return [0, 1, 2, 3, 4, 5, 6];
  if (found.length !== 2 || !/\bto\b|–|-/.test(text)) return found;
  const [first, last] = found;
  return Array.from({ length: ((last - first + 7) % 7) + 1 }, (_, i) => (first + i) % 7);
}

/** Minutes after midnight for "7 am", "8:30 pm" or "20:00". */
function clockTimes(text) {
  return [...text.toLowerCase().matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/g)].map(
    ([, hour, minute = '0', half]) =>
      ((half ? Number(hour) % 12 : Number(hour)) + (half === 'pm' ? 12 : 0)) * 60 + Number(minute),
  );
}

/**
 * The owner types the hours as text. Returns { open, close } in minutes after midnight, or null on a
 * day without hours. Text that cannot be read gets the hours in rules.json.
 */
export function hoursOn(time, rows) {
  const day = new Date(time).getDay();
  const readable = rows.map(([days, hours]) => ({ days: daysIn(days), times: clockTimes(hours) }));
  if (!readable.some(({ days, times }) => days.length && times.length === 2)) {
    return { open: rules.hours.open * 60, close: rules.hours.close * 60 };
  }
  const row = readable.find(({ days }) => days.includes(day));
  if (!row || row.times.length !== 2) return null;
  const [open, close] = row.times;
  return { open, close: close <= open ? close + 24 * 60 : close };
}

/** { open: true, until } now, or { open: false, next } with the next opening time. */
export function openingAt(time, rows) {
  for (let days = 0; days <= 7; days++) {
    const day = startOfDay(addDays(time, days));
    const hours = hoursOn(day, rows);
    if (!hours) continue;
    const at = (minutes) => new Date(day).setMinutes(minutes);
    if (time < at(hours.open)) return { open: false, next: at(hours.open) };
    if (time < at(hours.close)) return { open: true, until: at(hours.close) };
  }
  return { open: false, next: null };
}

/** Like openingAt, but closed as soon as an order could not be ready before we close. */
export function kitchenAt(time, rows, minutes) {
  const now = openingAt(time, rows);
  return now.open ? openingAt(time + minutes * MINUTE, rows) : now;
}

/** Times to collect an order: every 15 minutes, up to 15 minutes before closing. */
export function collectTimes(time, rows) {
  const now = kitchenAt(time, rows, rules.minutes.takeaway);
  const from = now.open ? time : now.next;
  if (from === null) return [];
  const { open, until = null } = openingAt(from, rows);
  if (!open) return [];
  const step = 15 * MINUTE;
  const times = [];
  const first = Math.ceil((from + rules.minutes.takeaway * MINUTE) / step) * step;
  for (let at = first; at <= until - step; at += step) times.push(at);
  return times;
}

export function isNapHour(time) {
  const hour = new Date(time).getHours();
  return hour >= rules.napHour.from && hour < rules.napHour.to;
}
