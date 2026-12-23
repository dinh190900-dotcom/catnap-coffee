// The member app, on a phone-sized screen, with the clock stopped on a day we know.
const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const PAGE = `file://${path.join(__dirname, '../dist/app.html')}`;
const NAP_HOUR = '2026-12-23T14:20:00'; // a Wednesday
let browser;
let page;
let errors;

before(async () => (browser = await chromium.launch()));
after(() => browser.close());

async function open({ time = NAP_HOUR, width = 390, height = 844 } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  page = await context.newPage();
  page.setDefaultTimeout(8000);
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install({ time: new Date(time) });
  await page.goto(PAGE);
}

async function signIn() {
  await page.click('text=I have a card');
  await page.click('text=Use the test card');
  await page.click('button:text-is("Sign in")');
  await page.waitForSelector('.home');
}

const tab = (name) => page.click(`.tabs a:has-text("${name}")`);
/** The kitchen begins, so the order can no longer be cancelled and the cats' tasks open. */
const kitchenBegins = () => page.clock.runFor(15_000);
const add = (id) => page.click(`[data-do="quick-add"][data-value="${id}"]`);
const text = (selector) => page.innerText(selector);

async function orderAtTable(id = 'latte') {
  await tab('Order');
  await add(id);
  await page.click('.basket-bar');
  await page.check('input[name="table"][value="4"]', { force: true });
  await page.click('[data-do="place-order"]');
  await page.waitForSelector('.following');
}

beforeEach(() => open());
const check = (name, steps) =>
  test(name, async () => {
    try {
      await steps();
      assert.deepEqual(errors, []);
    } finally {
      await page.context().close();
    }
  });

check('every button names something that exists', async () => {
  const folder = path.join(__dirname, '../src/app/scripts');
  const code = fs
    .readdirSync(folder, { recursive: true })
    .filter((name) => name.endsWith('.js'))
    .map((name) => fs.readFileSync(path.join(folder, name), 'utf8'))
    .join('\n');
  const used = [...code.matchAll(/data-(?:do|change|input|submit)="([\w-]+)"/g)].map(([, name]) => name);
  const missing = used.filter((name) => !new RegExp(`(^|\\s)(async )?'?${name}'?(\\(|:)`, 'm').test(code));
  assert.deepEqual([...new Set(missing)], []);
});

check('a new member joins and starts with an empty sofa', async () => {
  await page.click('text=Get my card');
  assert.equal((await page.locator('[aria-invalid]').count()) > 0, true);
  await page.fill('input[name="name"]', 'Mai');
  await page.fill('input[name="email"]', 'mai@example.com');
  await page.click('text=Get my card');
  await page.waitForSelector('.home');
  assert.match(await text('h1'), /Your sofa is free/);
  await tab('Card');
  assert.match(await text('.member'), /Blink/);
});

check('a dine-in order needs a table, takes the best voucher and moves on by itself', async () => {
  await signIn();
  await tab('Order');
  await add('latte');
  await add('croissant');
  await page.click('.basket-bar');
  await page.click('[data-do="place-order"]');
  assert.match(await text('.basket'), /Tap your table first/);
  await page.check('input[name="table"][value="4"]', { force: true });
  assert.match(await text('.sums'), /Nap hour/);
  await page.clock.runFor(1000);
  await page.click('[data-do="place-order"]');
  assert.match(await text('.following'), /Table 4/);
  await page.clock.runFor(20_000);
  assert.match(await text('[aria-current="step"]'), /Being made/);
  await page.clock.runFor(40_000);
  assert.match(await text('h1'), /Enjoy it/);
});

check('cancelling gives the voucher back', async () => {
  await signIn();
  await tab('Card');
  await page.click('.rows button:has-text("Free drink")');
  assert.match(await text('.order'), /Free drink is ready/);
  await orderAtTable();
  assert.match(await text('.receipt'), /Peach slept on your lap/);
  await page.click('text=Cancel order');
  assert.match(await text('.notice'), /voucher is back/);
  await tab('Card');
  assert.equal(await page.locator('.rows button:has-text("Free drink")').count(), 1);
});

check('the snowman stays behind when the order goes out', async () => {
  await signIn();
  await tab('Order');
  await add('snow');
  await add('croissant');
  await page.check('.ways input[value="delivery"]', { force: true });
  await page.click('.basket-bar');
  assert.match(await text('.basket'), /melts on the way/);
  assert.equal(await page.locator('.lines li').count(), 1);
});

check('a delivery needs a street with a number', async () => {
  await signIn();
  await tab('Order');
  await add('croissant');
  await page.check('.ways input[value="delivery"]', { force: true });
  await page.click('.basket-bar');
  await page.click('[data-do="place-order"]');
  assert.match(await text('.address'), /Where should we bring it/);
  await page.fill('#address-street', 'Birch Street');
  await page.clock.runFor(1000);
  await page.click('[data-do="place-order"]');
  assert.match(await text('.address'), /house number/);
  await page.fill('#address-street', '48 Birch Street');
  await page.clock.runFor(1000);
  await page.click('[data-do="place-order"]');
  assert.match(await text('.following'), /48 Birch Street/);
});

check('a photo brings the cat to the sofa, once in a season', async () => {
  await signIn();
  await tab('Cats');
  await page.click('.cat-shelves a:has-text("Miso")');
  assert.match(await text('.one-cat'), /Opens when you order at a table/);
  await orderAtTable('croissant');
  assert.equal(await page.locator('.wait').count(), 0);
  await kitchenBegins();
  await page.click('.wait');
  await page.waitForTimeout(500); // a tap at the same place right away counts as a double tap
  await page.click('text=Take the photo');
  await page.click('text=Use a drawing');
  await page.click('text=Keep it');
  assert.match(await text('h1'), /Miso came down to your sofa/);
  await page.click('text=Back to the room');
  await tab('Cats');
  assert.match(await text('.seat'), /Miso/);
  await page.click('.cat-shelves a:has-text("Ash")');
  assert.match(await text('.one-cat'), /One photo with each order/);
});

check('only the code of today wakes the voucher', async () => {
  await signIn();
  await orderAtTable('croissant');
  await kitchenBegins();
  await tab('Cats');
  await page.click('.cat-shelves a:has-text("Clover")');
  await page.click('text=Show the barista');
  const code = (await text('.sheet .centred')).match(/\d{4}/)[0];
  await page.fill('#code', code === '1111' ? '2222' : '1111');
  await page.click('text=Confirm');
  assert.match(await text('#code-problem'), /didn’t work/);
  await page.fill('#code', code);
  await page.click('text=Confirm');
  assert.match(await text('h1'), /Clover is asleep beside you/);
});

check('when the café is closed, the basket is safe and nothing is placed', async () => {
  await page.context().close();
  await open({ time: '2026-12-23T22:30:00' });
  await signIn();
  await tab('Order');
  await add('latte');
  await page.click('.basket-bar');
  assert.match(await text('.foot'), /We open at/);
  assert.equal(await page.locator('[data-do="place-order"]').count(), 0);
  await page.click('text=Try it as at');
  await page.waitForSelector('[data-do="place-order"]');
});

check('clear all can be undone, and back closes a sheet', async () => {
  await signIn();
  await tab('Order');
  await page.click('[data-do="open-item"][data-value="latte"]');
  await page.waitForSelector('dialog[open]');
  await page.goBack();
  assert.equal(await page.locator('dialog[open]').count(), 0);
  await add('latte');
  await page.click('.basket-bar');
  await page.click('text=Clear all');
  assert.match(await text('.basket'), /Nothing here yet/);
  await page.click('text=Undo');
  assert.equal(await page.locator('.lines li').count(), 1);
});

// ---------- found by the people who tried it ----------

check('something free is never spent without asking', async () => {
  await signIn();
  await tab('Order');
  await add('latte');
  await page.click('.basket-bar');
  assert.match(await text('.voucher'), /2 vouchers/);
  await page.click('text=Add something else');
  await add('croissant');
  await page.click('.basket-bar');
  assert.match(await text('.voucher'), /\$1 off/);
});

check('a double tap on Add stays on the menu', async () => {
  await signIn();
  await tab('Order');
  await page.click('[data-do="open-item"][data-value="latte"]');
  const { x, y, width, height } = await page.locator('[data-do="keep-draft"]').boundingBox();
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  await page.waitForTimeout(300);
  assert.match(page.url(), /#\/order$/);
  assert.match(await text('.basket-bar'), /1/);
});

check('a guest keeps the table when joining, and a member keeps the old basket', async () => {
  await signIn();
  await tab('Order');
  await add('cake');
  await tab('Card');
  await page.click('text=Sign out');
  await page.click('text=Just looking');
  await tab('Order');
  await add('croissant');
  await page.click('.basket-bar');
  await page.check('input[name="table"][value="3"]', { force: true });
  await page.click('[data-do="place-order"]');
  await page.click('text=I have a card');
  await page.click('text=Use the test card');
  await page.click('button:text-is("Sign in")');
  assert.match(await text('h1'), /Table 3/);
  assert.equal(await page.locator('.lines li').count(), 2);
});

check('a delivery to another town is stopped, and a take-away time is not remembered', async () => {
  await signIn();
  await tab('Order');
  await add('croissant');
  await page.check('.ways input[value="delivery"]', { force: true });
  await page.click('.basket-bar');
  await page.fill('#address-street', '5 Harbour Street, Riverton');
  await page.click('[data-do="place-order"]');
  assert.match(await text('.address'), /only deliver in Maplebrook/);
  await page.click('text=Take away instead');
  const time = await page.locator('select option').nth(3).getAttribute('value');
  await page.selectOption('select', time);
  await page.clock.runFor(1000);
  await page.click('[data-do="place-order"]');
  await page.waitForSelector('.following');
  await tab('Order');
  await add('croissant');
  await page.click('.basket-bar');
  assert.equal(await page.inputValue('select'), '0');
});

check('damaged saved data and broken addresses never leave an empty screen', async () => {
  await signIn();
  await tab('Order');
  await add('latte');
  const good = await page.evaluate(() => localStorage.getItem('catnap-app-v1'));
  const damages = [
    (record) => (record.orders = [{}, null, { id: '1', way: 'moon' }]),
    (record) => Object.assign(record, { vouchers: [null], done: null }),
    (record) => (record.place = null),
    (record) => (record.place = { way: 'moon', table: {} }),
    (record) => (record.basket = {}),
    (record) => (record.basket.lines = [null, { id: 'latte' }, { id: 'latte', chosen: {}, quantity: 'x' }]),
  ];
  for (const damage of damages) {
    const saved = JSON.parse(good);
    for (const record of Object.values(saved.records)) damage(record);
    await page.evaluate((text) => localStorage.setItem('catnap-app-v1', text), JSON.stringify(saved));
    for (const hash of ['#/home', '#/order', '#/basket', '#/cats', '#/card', '#/cats/%', '#/constructor']) {
      await page.evaluate((address) => (location.hash = address), hash);
      await page.reload();
      assert.ok((await text('#screen')).trim().length > 20, `${damage} leaves ${hash} empty`);
    }
  }
});

check('the focus returns to what opened a sheet', async () => {
  await signIn();
  await tab('Order');
  await page.focus('[data-do="open-item"][data-value="latte"]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('dialog[open]');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.equal(await page.evaluate(() => document.activeElement.dataset.value), 'latte');
});

check('an order that can still be cancelled brings no level gift', async () => {
  await page.click('text=I have a card');
  await page.click('text=Use the test card');
  await page.click('button:text-is("Sign in")');
  await tab('Order');
  await page.click('[data-do="open-item"][data-value="beans"]');
  await page.locator('.segments').first().locator('label').nth(1).click();
  for (let i = 0; i < 19; i++) await page.click('.stepper button[data-value="1"]');
  await page.click('[data-do="keep-draft"]');
  await page.check('.ways input[value="takeaway"]', { force: true });
  await page.click('.basket-bar');
  await page.click('[data-do="place-order"]');
  assert.match(await text('.following'), /You are Lap now/);
  await page.waitForTimeout(500);
  await page.click('text=Cancel order');
  await tab('Card');
  assert.match(await text('.member'), /Purr/);
  assert.doesNotMatch(await text('.card-page'), /drink of the month/);
});

check('another tab changes the basket while a line is open', async () => {
  await signIn();
  await tab('Order');
  for (const id of ['latte', 'croissant', 'cake']) await add(id);
  await page.click('.basket-bar');
  await page.click('[data-do="edit-line"][data-value="0"]');
  await page.click('.stepper button[data-value="1"]');
  const other = await page.context().newPage();
  await other.clock.install({ time: new Date(NAP_HOUR) });
  await other.goto(`${PAGE}#/basket`);
  await other.check('input[name="table"][value="2"]', { force: true });
  await page.waitForTimeout(200);
  await page.click('[data-do="keep-draft"]');
  await page.waitForFunction(() => !document.querySelector('dialog[open]'));
  assert.deepEqual(await page.locator('.lines .quantity').allInnerTexts(), ['2', '1', '1']);
  assert.match(await text('h1'), /Table 2/);
});

check('no order that would be ready after closing', async () => {
  await page.context().close();
  await open({ time: '2026-12-23T19:58:00' });
  await signIn();
  await tab('Order');
  await add('latte');
  await page.click('.basket-bar');
  assert.match(await text('.foot'), /We open at/);
});

for (const [width, height] of [
  [320, 568],
  [360, 640],
  [430, 932],
  [1280, 900],
]) {
  check(`nothing is cut off at ${width} × ${height}`, async () => {
    await page.context().close();
    await open({ width, height });
    await signIn();
    await tab('Order');
    await add('latte');
    for (const address of ['home', 'order', 'order!item/latte', 'basket', 'cats', 'cats/clover', 'card']) {
      await page.evaluate((hash) => {
        location.hash = `/${hash}`;
      }, address);
      await page.waitForTimeout(60);
      const wide = await page.evaluate(() => {
        const root = document.querySelector('dialog[open] .sheet-body') || document.getElementById('screen');
        return root.scrollWidth - root.clientWidth;
      });
      assert.equal(wide, 0, `${address} scrolls sideways`);
    }
  });
}
