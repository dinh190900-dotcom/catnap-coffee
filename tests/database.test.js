// The database design: today's content survives the move, and the database itself refuses wrong data.
const { before, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { load, read } = require('../db/content');
const firstContent = require('../src/content.json');

const SCHEMA = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch {
  // Older than Node.js 22.13: these tests are skipped.
}
const options = { skip: DatabaseSync ? false : 'needs Node.js 22.13 or newer' };

let db;
before(() => {
  if (!DatabaseSync) return;
  db = new DatabaseSync(':memory:');
  db.exec(SCHEMA);
  load(db, firstContent);
  db.exec(`
    INSERT INTO members (id, email, name, favourite_cat_id)
    VALUES (1, 'sam@example.com', 'Sam', 'Peach'), (2, 'bo@example.com', 'Bo', 'Miso');
    INSERT INTO vouchers (code, kind, value, min_cents, starts_on, ends_on)
    VALUES ('PURR10', 'percent', 10, 0, NULL, NULL),
           ('NAPTIME', 'delivery', 0, 0, NULL, NULL),
           ('XMAS5', 'amount', 500, 3000, '2026-12-01', '2026-12-31');
  `);
});

const count = (table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;

/** Saves an order the way the website will: everything in one transaction. */
function placeOrder({ id, requestId, member, discount = 0, total = 3700 - discount, voucher }) {
  db.exec('BEGIN');
  try {
    db.prepare(
      `INSERT INTO orders (id, request_id, member_id, name, address, phone,
                           items_cents, discount_cents, delivery_cents, total_cents)
       VALUES (?, ?, ?, 'Sam', '8 Mill Road', '5550100222', 3200, ?, 500, ?)`,
    ).run(id, requestId, member, discount, total);
    db.exec(`INSERT INTO order_items VALUES (${id}, 0, 'mug', 'Sleepy mug', '', 1600, 2)`);
    if (voucher) db.prepare('INSERT INTO voucher_uses VALUES (?, ?, ?)').run(voucher, member, id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

test('all content goes in and comes out the same', options, () => {
  const { rev, ...content } = firstContent;
  assert.deepEqual(read(db), content);
});

test('a failed load leaves nothing half done', options, () => {
  const rows = count('story');
  assert.throws(() => load(db, firstContent));
  assert.equal(count('story'), rows);
});

const WRONG_DATA = {
  'a price of 0': ["UPDATE dishes SET price_cents = 0 WHERE id = 'latte'", /CHECK/],
  'a price as text': ["UPDATE dishes SET price_cents = 'free' WHERE id = 'latte'", /cannot store/],
  'an unknown section': ["UPDATE dishes SET section = 'bar' WHERE id = 'latte'", /CHECK/],
  'a picture that does not exist': [
    `UPDATE dishes SET image_id = '${'a'.repeat(32)}' WHERE id = 'latte'`,
    /FOREIGN KEY/,
  ],
  'a second shop': ['INSERT INTO shop (id, fee_cents, free_from_cents) VALUES (2, 0, 0)', /CHECK/],
  'two sizes with one name': [
    "INSERT INTO product_options VALUES ('beans', 'choice', 5, '250 g', 900)",
    /UNIQUE/,
  ],
  'two members with one email': [
    "INSERT INTO members (email, name) VALUES ('SAM@example.com', 'Sam again')",
    /UNIQUE/,
  ],
};
for (const [name, [query, reason]] of Object.entries(WRONG_DATA)) {
  test(`refused: ${name}`, options, () => assert.throws(() => db.exec(query), reason));
}

test('orders and vouchers', options, () => {
  const withVoucher = { member: 1, discount: 320, voucher: 'PURR10' };
  placeOrder({ id: 1, requestId: 'first', ...withVoucher });
  placeOrder({ id: 2, requestId: 'second', ...withVoucher, member: 2 });

  const refused = [
    [{ id: 3, requestId: 'third', ...withVoucher }, /UNIQUE/], // the same voucher twice
    [{ id: 3, requestId: 'first', member: 1 }, /UNIQUE/], // a double click
    [{ id: 3, requestId: 'third', member: 1, total: 100 }, /CHECK/], // it does not add up
  ];
  for (const [order, reason] of refused) {
    assert.throws(() => placeOrder(order), reason);
    assert.equal(count('orders'), 2, 'no order is left behind');
  }
});

test('old orders keep their words after a price change', options, () => {
  db.exec("UPDATE products SET name = 'Big mug', price_cents = 9900 WHERE id = 'mug'");
  const item = db.prepare('SELECT name, unit_cents FROM order_items WHERE order_id = 1').get();
  assert.deepEqual({ ...item }, { name: 'Sleepy mug', unit_cents: 1600 });
});

test('forgetting a member keeps the order', options, () => {
  db.exec('DELETE FROM members WHERE id = 2');
  assert.equal(db.prepare('SELECT member_id FROM orders WHERE id = 2').get().member_id, null);
});

test('saving an old copy changes nothing', options, () => {
  const save = db.prepare(
    "UPDATE dishes SET price_cents = ?, version = version + 1 WHERE id = 'latte' AND version = ?",
  );
  assert.equal(save.run(480, 1).changes, 1);
  assert.equal(save.run(500, 1).changes, 0);
});

test('the list of new orders uses its index', options, () => {
  const plan = db
    .prepare("EXPLAIN QUERY PLAN SELECT * FROM orders WHERE status = 'new' ORDER BY created_at")
    .all();
  assert.match(plan.map((row) => row.detail).join(), /USING INDEX orders_by_status/);
});
