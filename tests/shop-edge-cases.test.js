// Things that testers broke once: two tabs, odd prices, long names, the Back button.
const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  ACCOUNTS,
  SIZES,
  createClient,
  fitsWidth,
  noProblems,
  shopSteps,
  startServer,
  useBrowser,
  wait,
} = require('./helpers');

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

const product = (content, id) => content.goods.find((item) => item.id === id);
const focusedId = (page) => page.evaluate(() => document.activeElement.id);
const openStore = (options = {}) => openPage({ url: `${server.url}/#store`, ...options });

async function openTwoTabs(options) {
  const first = await openStore(options);
  const second = await openStore({ ...options, context: first.context() });
  return [first, second];
}

test('two tabs share one basket', async () => {
  const [first, second] = await openTwoTabs();
  await shopSteps(first).buy('mug');
  await shopSteps(second).buy('tin');
  await first.waitForFunction(() => document.getElementById('basket-count').textContent === '2');
});

test('a basket that was emptied in another tab cannot be ordered', async () => {
  const [first, second] = await openTwoTabs({ size: SIZES.phone });
  await shopSteps(first).buy('mug');
  await first.click('#basket-continue');
  await second.click('#basket-button');
  await second.click('#basket-clear');
  await first.waitForSelector('#basket-empty', { state: 'visible' });
  assert.ok(await first.isHidden('#delivery-form'));
});

test('undo keeps the voucher, with two tabs open', async () => {
  const [page] = await openTwoTabs({ size: SIZES.phone, date: '2026-12-22' });
  const { signIn, buy, text } = shopSteps(page);
  await signIn();
  await buy('mug', { quantity: 2 });
  await page.click('#voucher-list button:has-text("XMAS5")');
  await page.click('#basket-clear');
  await wait(100); // time for the other tab to answer
  await page.click('#basket-undo');
  await wait(200);
  assert.equal(await text('#sum-voucher-code'), 'XMAS5');
  assert.ok(await page.isVisible('#sum-voucher'));

  for (let i = 0; i < 8; i += 1) await page.click('#basket-lines .stepper button:last-child');
  const focused = await page.evaluate(() => document.activeElement.ariaLabel);
  assert.match(focused, /^One fewer/, 'at 10, the focus moves to the other button');
});

test('exactly $40 is delivered free', async () => {
  await owner.edit((content) => {
    product(content, 'mug').price = 3.26;
    product(content, 'tin').price = 7.4;
  });
  const page = await openStore();
  const { buy, text } = shopSteps(page);
  await buy('mug', { quantity: 10 });
  await page.click('#basket-close');
  await buy('tin');
  assert.equal(await text('#sum-total'), '$40');
  assert.equal(await text('#sum-delivery'), 'Free');
});

test('money always reads as money, and things no longer sold are mentioned', async () => {
  const page = await openStore();
  const { buy, text } = shopSteps(page);
  await buy('mug', { quantity: 3 });
  await page.click('#basket-close');
  await buy('tin');
  await owner.edit((content) => {
    product(content, 'mug').price = 1.1;
    product(content, 'tin').show = false;
    content.shop.fee = 0.7;
  });
  await page.reload();
  await page.click('#basket-button');
  assert.ok(await page.isVisible('#basket-notice'));
  assert.equal(await text('#sum-items'), '$3.30');
  assert.equal(await text('#sum-delivery'), '$0.70');
});

test('the delivery form', async () => {
  const page = await openStore();
  const { buy, submit } = shopSteps(page);
  await buy('mug');
  await page.click('#basket-continue');
  await page.fill('#delivery-name', 'Sam');
  await page.fill('#delivery-address', '8 Mill Road');
  await page.fill('#delivery-phone', '(555) 010-0222');
  await page.click('#delivery-back');
  assert.equal(await focusedId(page), 'basket-continue');
  await page.click('#basket-continue');
  await submit('#delivery-form');
  assert.ok(await page.isVisible('#order-done'), 'brackets in a phone number are fine');
});

test('after signing out, the next person sees no old address', async () => {
  const page = await openStore({ size: SIZES.phone });
  const { signIn, buy, openAccount, windowsClosed } = shopSteps(page);
  await signIn();
  await buy('mug');
  await page.click('#basket-continue');
  await page.fill('#delivery-address', '8 Mill Road');
  await page.click('#delivery-back');
  await page.click('#basket-close');
  await windowsClosed();
  await openAccount();
  await page.click('#sign-out');
  await windowsClosed();
  await page.click('#basket-button');
  await page.click('#basket-continue');
  assert.equal(await page.inputValue('#delivery-address'), '');
  assert.equal(await page.inputValue('#delivery-name'), '');
});

test('Back closes a window first, then leaves the page', async () => {
  const page = await openStore();
  await shopSteps(page).menuLink('Menu');
  await page.click('#basket-button');
  await page.goBack();
  await page.waitForSelector('#basket', { state: 'hidden' });
  assert.match(page.url(), /#menu$/);
  await page.goBack();
  await page.waitForURL(/#store$/);
});

test('Back is right when a window and the page are left at once', async () => {
  const page = await openStore();
  for (let i = 0; i < 6; i += 1) {
    await page.evaluate(() => document.querySelector('[data-product=mug]').click());
    await wait(60);
    await page.evaluate(() => {
      document.getElementById('detail-close').click();
      document.querySelector('.view:not([hidden]) nav a[href="#about"]').click();
    });
    await page.waitForURL(/#about$/);
    await page.goBack();
    await page.waitForURL(/#store$/);
  }
});

test('from the join form to signing in, and from joining to the basket', async () => {
  const page = await openStore({ size: SIZES.phone });
  const { buy, menuLink, submit, windowsClosed } = shopSteps(page);
  await buy('mug');
  await page.click('#basket-close');
  await windowsClosed();
  await menuLink('About us');
  await page.fill('#join-name', 'Bo');
  await page.fill('#join-email', ACCOUNTS.member.email);
  await submit('#join-form');
  await page.click('#join-email-error button');
  assert.equal(await page.inputValue('#sign-in-email'), ACCOUNTS.member.email);
  await page.click('#account-close');
  await windowsClosed();
  await page.fill('#join-email', 'bo@example.com');
  await submit('#join-form');
  await page.click('#joined-action');
  assert.ok(await page.isVisible('#basket-full'));
  assert.ok(await page.locator('#voucher-list button').first().isVisible());
});

test('long names fit and do not overlap', async () => {
  await owner.edit((content) => {
    content.menu.forEach((dish, i) => {
      dish.loved = false;
      dish.name =
        i % 2
          ? 'Schokoladenkuchenstück mit Sahne und Kirschen obendrauf'
          : 'Salted caramel oat milk cold brew';
    });
    content.goods.forEach((item, i) => (item.show = i < 1));
    content.shop.heroTitle = 'Come in, sit down and stay until all the cats wake';
    content.cats[0].name = 'Bartholomew Whiskerstone-Smith';
  });
  for (const width of [360, 768, 1280]) {
    const page = await openPage({ size: { width, height: 800 } });
    for (const view of ['home', 'menu', 'store', 'about']) {
      await page.goto(`${server.url}/?${view}#${view}`);
      assert.ok(await fitsWidth(page), `${view} fits at ${width}`);
      const overlaps = await page.evaluate(() => {
        const boxOf = (element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return range.getBoundingClientRect();
        };
        const touch = (a, b) =>
          a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        return [...document.querySelectorAll('.view:not([hidden]) .shelf')].some((shelf) => {
          const boxes = [...shelf.querySelectorAll('b')].map(boxOf);
          return boxes.some((box, i) => boxes.slice(i + 1).some((other) => touch(box, other)));
        });
      });
      assert.ok(!overlaps, `names overlap in ${view} at ${width}`);
    }
    noProblems(page);
  }
});

test('a shop with nothing to sell says so', async () => {
  await owner.edit((content) => {
    content.goods.forEach((item) => (item.show = false));
    content.menu.forEach((dish) => (dish.loved = false));
  });
  const page = await openStore();
  assert.match(await page.textContent('.store-panel'), /Nothing to deliver/);
  await shopSteps(page).menuLink('Menu');
  assert.ok(await page.isHidden('.menu-card-loved'), 'no empty “Most loved”');
});

test('cats with few or no photos', async () => {
  const photos = (texts) => texts.map((text) => ({ image: '', text }));
  await owner.edit((content) => {
    const [cat] = content.cats;
    content.cats.push(
      { ...cat, id: 'pickle', name: 'Pickle', photos: photos(['', 'hello there', '']) },
      { ...cat, id: 'dot', name: 'Dot', photos: photos(['', '', '']) },
    );
  });
  const page = await openPage({ url: `${server.url}/#about` });
  await page.click('[data-cat=pickle]');
  assert.equal(await page.locator('.album figure').count(), 1);
  await page.click('#detail-close');
  await shopSteps(page).windowsClosed();
  await page.click('[data-cat=dot]');
  assert.equal((await page.textContent('.album')).trim(), 'Dot', 'the badge picture is used');
});

test('the stamps fit the card at 320 px', async () => {
  const page = await openPage({ size: { width: 320, height: 640 }, url: `${server.url}/#about` });
  const fit = await page.evaluate(() => {
    const right = (element) => element.getBoundingClientRect().right;
    const card = document.querySelector('.club .member-card');
    return [...card.querySelectorAll('.stamps svg')].every((stamp) => right(stamp) < right(card) - 4);
  });
  assert.ok(fit);
});
