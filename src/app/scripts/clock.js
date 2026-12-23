// The time, and how the app writes it.
import { readStored, store } from '../../shared/storage.js';
import { startOfDay } from './rules/days.js';

// People also look at this practice app when the café is closed. They can move its clock to the afternoon.
const SHIFT_KEY = 'catnap-app-clock';
const PRACTICE_TIME = { hour: 14, minute: 20 };

export const now = () => Date.now() + (readStored(SHIFT_KEY) || 0);

export const isPractising = () => Boolean(readStored(SHIFT_KEY));

export function moveToAfternoon() {
  const { hour, minute } = PRACTICE_TIME;
  store(SHIFT_KEY, new Date(startOfDay(Date.now())).setHours(hour, minute) - Date.now());
}

export const backToRealTime = () => store(SHIFT_KEY, 0);

const format = (options) => {
  const formatter = new Intl.DateTimeFormat('en-US', options);
  return (time) => formatter.format(time);
};

const clockFormat = format({ hour: 'numeric', minute: '2-digit' });

/** 7 am, 2:35 pm */
export const clockTime = (time) => clockFormat(time).replace(':00', '').replace(/\s/, ' ').toLowerCase();

const dayFormat = format({ month: 'long', day: 'numeric' });
const weekdayFormat = format({ weekday: 'long' });

/** 8 January */
export const dayMonth = (time) => dayFormat(time).split(' ').reverse().join(' ');

const daysBetween = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / 86_400_000);

/** '', 'tomorrow' or 'Monday', for a time in the coming week. */
export function dayWord(time) {
  const days = daysBetween(now(), time);
  if (days === 0) return '';
  return days === 1 ? 'tomorrow' : weekdayFormat(time);
}

/** 7:15 am, or 7:15 am tomorrow */
export const whenText = (time) => `${clockTime(time)} ${dayWord(time)}`.trim();
