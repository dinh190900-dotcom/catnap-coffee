// What the third round found in the shop: whole visits, two tabs, and a page that stays open.
const { after, beforeEach, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { createClient, noProblems, shopSteps, startServer, useBrowser } = require('./helpers');

const openPage = useBrowser();
let server;
let owner;
let firstContent;

before(async () => {
  server = await startServer();
  owner = createClient(server.url);
  await owner.signIn();
  firstContent = (await owner.call('GET', '/api/content')).json;
});
after(() => server.stop());
beforeEach(() =>
  owner.edit((content) => Object.assign(content, structuredClone({ ...firstContent, rev: content.rev }))),
);

const SMALL_PHONE = { width: 390, height: 740 };
const DECEMBER = '2026-12-22';
const openStore = (options) => openPage({ url: `${server.url}/#store`, ...options });
const product = (content, id) => content.goods.find((other) => other.id === id);
const fewer = (page) => page.click('#basket-lines .stepper button:first-child');
const more = (page) => page.click('#basket-lines .stepper button:last-child');

async function fillDelivery(page, phone = '0912 345 678') {
  await page.click('#basket-continue');
  await page.fill('#delivery-name', 'Lan');
  await page.fill('#delivery-address', '12 Lê Lợi');
  await page.fill('#delivery-phone', phone);
}

test('a new price and a voucher that was taken off are both told, also after a second reload', async () => {
  const page = await openStore({ date: DECEMBER });
  const { buy, signIn, text, useVoucher } = shopSteps(page);
  await signIn();
  await buy('mug', { quantity: 2 });
  await useVoucher('XMAS5');
  await owner.edit((content) => (product(content, 'mug').price = 14));
  await page.reload();
  await page.reload();
  await page.click('#basket-button');
  assert.match(await text('#basket-notice'), /Sleepy mug is now \$14\. XMAS5 was taken off\. Add \$2 more/);
});

test('the notice is gone after the order, and the thanks name the phone', async () => {
  const page = await openStore();
  const { buy, submit, text } = shopSteps(page);
  await buy('mug');
  await owner.edit((content) => (product(content, 'mug').price = 19));
  await page.reload();
  await page.click('#basket-button');
  await fillDelivery(page, '0912 345');
  await submit('#delivery-form');
  assert.match(await text('#delivery-phone-error'), /8 to 15/);
  await page.fill('#delivery-phone', '0912 345 678');
  await submit('#delivery-form');
  assert.match(await text('#order-thanks'), /0912 345 678/);
  assert.ok(await page.isHidden('#basket-notice'));
});

test('the reason why a voucher does not fit follows the basket', async () => {
  const page = await openStore({ date: DECEMBER });
  const { buy, signIn, text, useVoucher } = shopSteps(page);
  const reason = () => text('#voucher-code-error');
  await signIn();
  await buy('tin', { quantity: 3 });
  await useVoucher('NAPTIME');
  await more(page);
  assert.match(await reason(), /NAPTIME was taken off\. Delivery is already free/);
  await fewer(page);
  assert.equal(await reason(), '');
  await fewer(page);
  await useVoucher('XMAS5');
  assert.match(await reason(), /Add \$8 more/);
  await fewer(page);
  assert.match(await reason(), /Add \$19 more/);
  for (let i = 0; i < 3; i += 1) await more(page);
  assert.equal(await reason(), '');
});

test('signing out in one tab clears the address in the other', async () => {
  const page = await openStore();
  const { buy, signIn } = shopSteps(page);
  await signIn();
  await buy('mug');
  await fillDelivery(page);
  const other = await openStore({ context: page.context() });
  await shopSteps(other).openAccount();
  await other.click('#sign-out');
  await page.waitForFunction(() => document.querySelector('#delivery-address').value === '');
  assert.equal(await page.inputValue('#delivery-phone'), '');
});

test('an older tab keeps a new product in the basket', async () => {
  const oldTab = await openStore();
  await owner.edit((content) =>
    content.goods.push({ ...product(content, 'mug'), id: 'paw-cup', name: 'Paw cup' }),
  );
  const newTab = await openStore({ context: oldTab.context() });
  await shopSteps(newTab).buy('paw-cup');
  await oldTab.click('#basket-button');
  assert.ok(await oldTab.isHidden('#basket-notice'));
  await oldTab.click('#basket-shop');
  await shopSteps(oldTab).buy('jam');
  await newTab.waitForFunction(() => document.querySelectorAll('#basket-lines li').length === 2);
  await newTab.reload();
  await newTab.click('#basket-button');
  assert.match(await newTab.textContent('#basket-lines'), /Paw cup/);
  noProblems(oldTab);
});

test('a page left open over New Year takes no December voucher', async () => {
  const page = await openStore({ date: '2026-12-31' });
  const { buy, signIn, submit, text, useVoucher } = shopSteps(page);
  await signIn();
  await buy('mug', { quantity: 2 });
  await useVoucher('XMAS5');
  await fillDelivery(page);
  await page.clock.setFixedTime(new Date('2027-01-01T00:10:00'));
  await submit('#delivery-form');
  assert.equal(await text('#sum-total'), '$37');
  assert.match(await text('#voucher-code-error'), /only works in December/);

  await page.clock.setFixedTime(new Date('2026-12-31T23:55:00'));
  await useVoucher('XMAS5');
  await page.click('#basket-close');
  await page.clock.setFixedTime(new Date('2027-01-01T00:10:00'));
  await page.click('#basket-button');
  assert.match(await text('#basket-notice'), /only works in December/);
});

test('“Put everything back” is still there when the basket opens again', async () => {
  const page = await openStore();
  await shopSteps(page).buy('mug');
  await page.click('#basket-clear');
  await page.click('#basket-close');
  await page.click('#basket-button');
  await page.click('#basket-undo');
  assert.equal(await page.locator('#basket-lines li').count(), 1);
});

test('an email without a card goes along to the join form', async () => {
  const page = await openStore();
  const { openAccount, submit } = shopSteps(page);
  await openAccount();
  await page.fill('#sign-in-email', 'lan@example.com');
  await submit('#sign-in-form');
  await page.click('#account-join');
  assert.equal(await page.inputValue('#join-email'), 'lan@example.com');
});

test('on a small phone, the message about the limit can be seen', async () => {
  const page = await openStore({ size: SMALL_PHONE });
  const { buy, choose } = shopSteps(page);
  await buy('beans', { quantity: 9 });
  await page.click('#basket-close');
  await choose('beans', { options: ['Ground'], quantity: 2 });
  await page.click('#detail .buy-row .button');
  const message = await page.locator('#detail [role=status]').boundingBox();
  assert.ok(message.y + message.height <= SMALL_PHONE.height);
});

for (const scale of [1.15, 1.5, 2]) {
  test(`with text ×${scale} on a phone, everything stays on the screen`, async () => {
    const page = await openStore({ size: SMALL_PHONE });
    const enlarge = () =>
      page.evaluate((times) => {
        const elements = [...document.querySelectorAll('body *')].filter((e) => !e.dataset.big);
        const sizes = elements.map((element) => parseFloat(getComputedStyle(element).fontSize));
        elements.forEach((element, i) => {
          element.dataset.big = 'yes';
          element.style.fontSize = `${sizes[i] * times}px`;
        });
      }, scale);
    const right = async (selector) => {
      const box = await page.locator(selector).boundingBox();
      return box.x + box.width;
    };
    await enlarge();
    assert.ok((await right('.view:not([hidden]) .account-button')) <= 390);
    assert.ok((await right('.view:not([hidden]) nav a:last-child')) <= 390);
    await page.click('[data-product=mug]');
    await enlarge();
    assert.ok((await right('#detail .buy-row .button')) <= 390);
    await page.click('#detail .buy-row .button');
    await page.waitForTimeout(400); // the window slides in
    const title = await page.locator('#basket-title').boundingBox();
    const clear = await page.locator('#basket-clear').boundingBox();
    assert.ok(clear.x >= title.x + title.width || clear.y >= title.y + title.height - 1);
    assert.ok(clear.x + clear.width <= 390);
  });
}

test('on every phone, the menu is one line at the normal text size', async () => {
  for (const width of [320, 340, 360, 375, 390, 412, 430, 431, 480]) {
    const page = await openStore({ size: { width, height: 700 } });
    const head = await page.locator('.view:not([hidden]) .site-header .wrap').boundingBox();
    assert.ok(head.height < 50, `${width} px`);
    await page.close();
  }
});
