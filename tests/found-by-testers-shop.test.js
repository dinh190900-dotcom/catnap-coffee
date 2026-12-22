// Bugs that testers found in the shop. Each test does what the tester did.
const { after, beforeEach, before, test } = require('node:test');
const assert = require('node:assert/strict');
const { SIZES, createClient, noProblems, shopSteps, startServer, useBrowser } = require('./helpers');

const openPage = useBrowser();
const BASKET = 'catnap-basket-v2';
const MEMBERS = 'catnap-members-v2';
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

const openStore = (options) => openPage({ url: `${server.url}/#store`, ...options });
const product = (content, id) => content.goods.find((other) => other.id === id);

/** Puts something in the browser's storage, and opens the store as a returning visitor. */
async function openStoreWith(key, value) {
  const page = await openStore();
  await page.evaluate(([name, text]) => localStorage.setItem(name, text), [key, JSON.stringify(value)]);
  await page.reload();
  return page;
}

for (const size of [SIZES.phone, SIZES.desktop]) {
  test(`the head of a scrolled basket covers nothing at ${size.width} px`, async () => {
    const page = await openStore({ size: { width: size.width, height: 600 } });
    const { buy } = shopSteps(page);
    for (const id of ['beans', 'jam', 'mug', 'tin']) {
      await buy(id);
      if (id !== 'tin') await page.click('#basket-close');
    }
    const covered = await page.evaluate(() => {
      const scroller = document.querySelector('.basket-inner');
      const head = document.querySelector('.basket-head').getBoundingClientRect();
      scroller.scrollTop = 140;
      return head.bottom > scroller.getBoundingClientRect().top + 1;
    });
    assert.equal(covered, false);
    await page.locator('#basket-lines li', { hasText: 'Sleepy mug' }).getByText('Remove').click();
    assert.equal(await page.locator('#basket-lines li').count(), 3);
    noProblems(page);
  });
}

test('addresses in other languages', async () => {
  const page = await openStore();
  const { buy, submit, text } = shopSteps(page);
  await buy('tin');
  await page.click('#basket-continue');
  for (const [address, right] of [
    ['12 Lê Lợi', true],
    ['7 Đỗ Bí', true],
    ['5 Öå gata', true],
    ['12', false],
    ['Lê Lợi', false],
  ]) {
    await page.fill('#delivery-address', address);
    await submit('#delivery-form');
    assert.equal((await text('#delivery-address-error')) === '', right, address);
  }
});

test('the limit of 10 counts all sizes and grinds of a product', async () => {
  const page = await openStore();
  const { buy, choose, text } = shopSteps(page);
  await buy('beans', { quantity: 9 });
  await page.click('#basket-close');
  await choose('beans', { options: ['Ground'], quantity: 2 });
  await page.click('#detail .buy-row .button');
  assert.match(await text('#detail'), /You already have 9 in your basket/);
  await page.click('#detail .stepper button:first-child');
  await page.click('#detail .buy-row .button');
  assert.equal(await page.locator('#basket-lines .stepper button:last-child:disabled').count(), 2);
});

test('a new price is mentioned once', async () => {
  const page = await openStore();
  await shopSteps(page).buy('mug');
  await owner.edit((content) => (product(content, 'mug').price = 20));
  await page.reload();
  await page.click('#basket-button');
  assert.match(await page.textContent('#basket-notice'), /Sleepy mug is now \$20/);
  await page.reload();
  await page.click('#basket-button');
  assert.ok(await page.isHidden('#basket-notice'));
});

const DAMAGED = [
  [BASKET, { lines: [null] }],
  [BASKET, { lines: [], voucher: 'constructor' }],
  [MEMBERS, { cards: { 'a@b.cc': {}, 'c@d.ee': null }, signedIn: 'a@b.cc' }],
  [MEMBERS, { cards: {}, signedIn: 'constructor' }],
];
test('damaged storage does not stop the shop', async () => {
  for (const [key, value] of DAMAGED) {
    const page = await openStoreWith(key, value);
    assert.equal(await page.locator('#store-list li').count(), 6, JSON.stringify(value));
    noProblems(page);
    await page.close();
  }
});

test('addresses that are JavaScript words show the home page', async () => {
  for (const word of ['constructor', 'toString', '__proto__']) {
    const page = await openPage({ url: `${server.url}/#${word}` });
    assert.equal(await page.title(), 'Catnap Coffee');
    assert.ok(await page.isVisible('[data-view=home]'));
    await page.close();
  }
});

test('10% of one cent is no discount, and not free delivery', async () => {
  await owner.edit((content) => (product(content, 'mug').price = 0.01));
  const page = await openStore();
  const { buy, signIn, text, useVoucher } = shopSteps(page);
  await signIn();
  await buy('mug');
  await useVoucher('PURR10');
  assert.equal(await text('#sum-discount'), '−$0.00');
});

test('an email with two dots in a row is refused', async () => {
  const page = await openStore();
  const { openAccount, submit, text } = shopSteps(page);
  await openAccount();
  await page.fill('#sign-in-email', 'sam@example..com');
  await submit('#sign-in-form');
  assert.match(await text('#sign-in-email-error'), /Check the email/);
});

test('price tags on one shelf look the same', async () => {
  await owner.edit((content) => (product(content, 'tin').price = 11.5));
  const page = await openStore();
  const tags = await page.locator('#store-list .price-tag').allTextContents();
  assert.ok(
    tags.every((tag) => /\.\d\d$/.test(tag)),
    tags.join(),
  );
});

test('very long words break, and do not make the page wider', async () => {
  const long = 'W'.repeat(60);
  await owner.edit((content) => {
    content.shop.goodsTitle = long;
    content.shop.town = long;
    product(content, 'mug').name = long;
  });
  const page = await openStore({ size: { width: 320, height: 700 } });
  await shopSteps(page).buy('mug');
  await page.waitForTimeout(400); // the window slides in
  const remove = await page.locator('#basket-lines .text-button').boundingBox();
  assert.ok(remove.x + remove.width <= 320);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
});

test('a long text on the home page stays on white', async () => {
  await owner.edit((content) => {
    content.shop.heroTitle = 'Lovely warm cinnamon coffee '.repeat(2).trim().slice(0, 50);
    content.shop.heroText = 'Lovely warm cinnamon coffee '.repeat(6).slice(0, 160).trim();
  });
  const page = await openPage({ size: { width: 320, height: 740 }, url: server.url });
  const { textEnd, whiteEnd } = await page.evaluate(() => {
    const text = document.querySelector('.hero-text');
    return {
      textEnd: text.offsetHeight,
      whiteEnd: parseFloat(getComputedStyle(text, '::before').height) - 0.26 * window.innerHeight,
    };
  });
  assert.ok(whiteEnd > textEnd - 20, `the text ends at ${textEnd}, the white at ${whiteEnd}`);
});

test('the home title stays under the menu when only the text is twice as large', async () => {
  const page = await openPage({ url: server.url });
  await page.evaluate(() => {
    const elements = [...document.querySelectorAll('.hero *')];
    const sizes = elements.map((element) => parseFloat(getComputedStyle(element).fontSize));
    elements.forEach((element, i) => (element.style.fontSize = `${sizes[i] * 2}px`));
  });
  const menu = await page.locator('.hero nav').boundingBox();
  const title = await page.locator('.hero h1').boundingBox();
  assert.ok(title.y >= menu.y + menu.height);
});

test('small things on a phone: a round button, and room around errors', async () => {
  const page = await openPage({ size: SIZES.phone, url: `${server.url}/#menu` });
  const button = await page.locator('.view:not([hidden]) .account-button').boundingBox();
  assert.deepEqual([button.width, button.height], [44, 44]);
  await shopSteps(page).openAccount();
  await page.keyboard.press('Enter');
  const field = await page.locator('#sign-in-email').boundingBox();
  const error = await page.locator('#sign-in-email-error').boundingBox();
  assert.ok(error.y - (field.y + field.height) >= 6);
});

test('after a reload with a window open, Back goes to the page before', async () => {
  const page = await openPage({ url: server.url });
  await shopSteps(page).menuLink('Store');
  await page.click('[data-product=mug]');
  await page.reload();
  await page.waitForFunction(() => !window.history.state?.window);
  await page.goBack();
  assert.ok(await page.isVisible('[data-view=home]'));
});
