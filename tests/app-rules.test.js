// The rules of the member app: hours, levels, vouchers and prices. No browser needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const esbuild = require('esbuild');

function load(name) {
  const file = path.join(__dirname, '../src/app/scripts/rules', name);
  const { outputFiles } = esbuild.buildSync({
    entryPoints: [file],
    bundle: true,
    format: 'cjs',
    write: false,
  });
  const loaded = new Module(file);
  loaded._compile(outputFiles[0].text, file);
  return loaded.exports;
}

const days = load('days.js');
const { LEVELS, freeDeliveryFrom, levelFor, pawsOf } = load('levels.js');
const { giftsDue, voucherValue } = load('vouchers.js');
const { priceBasket } = load('prices.js');

const at = (text) => new Date(text).getTime();
const clock = (time) => new Date(time).toTimeString().slice(0, 5);
const HOURS = [
  ['Monday to Friday', '7 am – 8 pm'],
  ['Saturday, Sunday', '8 am – 10 pm'],
];
const [blink, purr, lap] = LEVELS;

test('opening hours are read from the owner’s text', () => {
  assert.equal(days.openingAt(at('2026-12-23T09:00'), HOURS).open, true);
  assert.equal(clock(days.openingAt(at('2026-12-23T21:00'), HOURS).next), '07:00');
  assert.equal(
    clock(days.openingAt(at('2026-12-25T21:00'), HOURS).next),
    '08:00',
    'Friday night to Saturday',
  );
  assert.equal(clock(days.openingAt(at('2026-12-26T21:00'), HOURS).until), '22:00');
  const closedOnMonday = [['Tuesday – Sunday', '9:30 – 18:00']];
  assert.equal(new Date(days.openingAt(at('2026-12-21T12:00'), closedOnMonday).next).getDay(), 2);
  assert.equal(days.openingAt(at('2026-12-21T12:00'), [['Whenever', 'we wake up']]).open, true);
});

test('times to collect: every 15 minutes, and tomorrow when closed', () => {
  const evening = days.collectTimes(at('2026-12-23T19:12'), HOURS).map(clock);
  assert.deepEqual(evening, ['19:30', '19:45']);
  assert.equal(clock(days.collectTimes(at('2026-12-23T22:00'), HOURS)[0]), '07:15');
});

test('December belongs to the winter of the next year', () => {
  assert.equal(days.seasonKey(at('2026-12-01T10:00')), days.seasonKey(at('2027-02-28T10:00')));
  assert.notEqual(days.seasonKey(at('2027-02-28T10:00')), days.seasonKey(at('2027-03-01T10:00')));
  assert.equal(days.seasonEnds(at('2026-12-23T10:00')), at('2027-03-01T00:00'));
  assert.equal(days.seasonEnds(at('2027-02-10T10:00')), at('2027-03-01T00:00'));
});

test('levels: paws of the last 12 months, without cancelled orders', () => {
  const now = at('2026-12-23T10:00');
  const orders = [
    { at: at('2026-12-01T10:00'), paws: 149 },
    { at: at('2025-12-01T10:00'), paws: 500 },
    { at: at('2026-12-02T10:00'), paws: 90, cancelled: true },
  ];
  assert.equal(pawsOf(orders, now), 149);
  assert.equal(levelFor(149).level.id, 'blink');
  assert.equal(levelFor(149).missing, 1);
  assert.equal(levelFor(150).level.id, 'purr');
  assert.equal(levelFor(5000).next, null);
  assert.equal(freeDeliveryFrom(purr, 20), 20, 'a lower limit of the owner counts');
  assert.equal(freeDeliveryFrom(blink, 0), 0);
});

const latte = {
  id: 'latte',
  price: 4.5,
  isDrink: true,
  groups: [
    {
      id: 'size',
      items: [
        ['Regular', 0],
        ['Large', 1],
      ],
    },
    {
      id: 'milk',
      items: [
        ['Whole milk', 0],
        ['Oat milk', 0.6],
      ],
    },
  ],
};
const cake = { id: 'cake', price: 6, isDrink: false, groups: [] };
const line = (item, quantity = 1, chosen = {}) => ({ item, quantity, chosen });
const price = (change) =>
  priceBasket({
    lines: [line(latte)],
    way: 'takeaway',
    time: at('2026-12-23T10:00'), // a Wednesday
    level: blink,
    voucher: null,
    shop: { fee: 5, freeFrom: 40 },
    nameOf: (id) => id,
    ...change,
  });

test('prices: choices, and a free larger size on Tuesday from Purr', () => {
  const large = [line(latte, 2, { size: 'Large', milk: 'Oat milk' })];
  assert.equal(price({ lines: large }).total, 12.2);
  assert.equal(price({ lines: large, level: purr }).total, 12.2, 'not on a Wednesday');
  assert.equal(price({ lines: large, level: purr, time: at('2026-12-22T10:00') }).total, 10.2);
  assert.equal(price({ lines: large, time: at('2026-12-22T10:00') }).total, 12.2, 'not for Blink');
});

test('prices: nap hour takes 15% off drinks, only when you dine in', () => {
  const lines = [line(latte, 2), line(cake)];
  const time = at('2026-12-23T14:30');
  assert.equal(price({ lines, time, way: 'dinein' }).nap, 1.36); // 0.68 for each cup
  assert.equal(price({ lines, time, way: 'dinein' }).total, 13.64);
  assert.equal(price({ lines, time }).nap, 0);
  assert.equal(price({ lines, way: 'dinein', time: at('2026-12-23T16:00') }).nap, 0);
});

test('prices: a free drink in nap hour takes off exactly what it costs', () => {
  const order = { lines: [line(latte), line(cake)], time: at('2026-12-23T14:30'), way: 'dinein' };
  assert.equal(price({ ...order, voucher: { free: 'drink' } }).total, price({ lines: [line(cake)] }).total);
});

test('prices: delivery gets cheaper with the level', () => {
  const lines = [line(cake, 3)];
  assert.equal(price({ lines, way: 'delivery' }).fee, 5);
  assert.equal(price({ lines, way: 'delivery', level: purr }).untilFreeDelivery, 7);
  assert.equal(price({ lines, way: 'delivery', level: lap }).total, 18);
  assert.equal(price({ lines: [], way: 'delivery' }).total, 0);
});

test('vouchers: what they take off, and why they wait', () => {
  const off = (voucher, lines) => {
    const { voucher: amount, voucherProblem, total } = price({ voucher, lines });
    return [amount, voucherProblem, total];
  };
  assert.deepEqual(off({ off: 1 }, [line(latte)]), [0, 'Add $0.50 more to use it', 4.5]);
  assert.deepEqual(off({ off: 1 }, [line(latte, 2)]), [1, '', 8]);
  assert.deepEqual(off({ free: 'drink' }, [line(latte), line(cake)]), [4.5, '', 6]);
  assert.deepEqual(off({ free: 'cake' }, [line(latte)]), [0, 'Add cake to use it', 4.5]);
  assert.equal(voucherValue({ free: 'drink' }, [{ isDrink: true, each: 9, quantity: 1 }]).off, 7);
});

test('prices: a free drink in nap hour is worth its nap price, so nothing goes below zero', () => {
  const sums = price({ way: 'dinein', time: at('2026-12-23T14:30'), voucher: { free: 'drink' } });
  assert.equal(sums.total, 0);
  assert.equal(sums.paws, 0);
});

test('gifts: once each, and only for those who should get them', () => {
  const now = at('2026-12-23T10:00');
  const member = { birthMonth: 12, vouchers: [], joined: at('2026-01-01T10:00') };
  assert.deepEqual(
    giftsDue(member, lap, now).map(({ id }) => id),
    ['birthday-2026', 'month-2026-12'],
  );
  const [gift] = giftsDue(member, blink, now);
  assert.deepEqual(giftsDue({ ...member, vouchers: [gift] }, blink, now), []);
  assert.deepEqual(giftsDue({ ...member, birthMonth: 5 }, purr, now), []);
});
