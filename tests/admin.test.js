// The owner signs in, edits the shop, and the shop shows it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  ACCOUNTS,
  PICTURE,
  SIZES,
  adminSteps,
  fileUrl,
  fitsWidth,
  noProblems,
  shopSteps,
  startServer,
  useBrowser,
} = require('./helpers');

const openPage = useBrowser();

for (const [name, size] of Object.entries({ desktop: SIZES.desktop, phone: SIZES.phone })) {
  test(`the owner's work on a ${name}`, async (t) => {
    const server = await startServer();
    t.after(() => server.stop());
    const page = await openPage({ size, url: `${server.url}/admin` });
    const shop = await openPage({ context: page.context() });
    const admin = adminSteps(page);
    const inShop = shopSteps(shop);
    const openShop = async (view) => {
      await shop.goto('about:blank');
      await shop.goto(`${server.url}/#${view}`);
    };
    const notice = (text) => page.waitForSelector(`#notice:has-text("${text}")`);

    await t.test('signing in', async () => {
      assert.ok(await page.isHidden('#app'), 'nothing shows before signing in');
      assert.ok(await page.isHidden('#test-account'), 'a real server does not offer the test account');
      await page.click('#login-form .primary');
      assert.equal(await page.textContent('#login-error'), 'Type your email.');
      await page.fill('#login-email', ACCOUNTS.admin.email);
      await page.fill('#login-password', 'nope');
      await page.click('#login-form .primary');
      await page.waitForSelector('#login-error:has-text("not right")');
      await admin.signIn();
      assert.equal(await admin.rows(), 28);
      assert.ok(await fitsWidth(page));
    });

    await t.test('change a price and a name', async () => {
      await admin.edit('Latte');
      await admin.field('Price in dollars').fill('abc');
      await page.click('#editor-save');
      assert.match(await admin.error(), /needs a number/);
      await admin.field('Price in dollars').fill('4,80');
      await admin.field('Name').fill('House latte');
      await admin.save();
      await openShop('menu');
      const dish = shop.locator('#coffee-list li', { hasText: 'House latte' });
      assert.equal(await dish.locator('.price-tag').textContent(), '$4.80');
    });

    await t.test('add a dish with a picture', async () => {
      await page.getByRole('button', { name: 'Add a dish' }).click();
      await page.click('#editor-save');
      assert.match(await admin.error(), /Name/);
      await admin.field('Name').fill('Honey toast & jam');
      await admin.field('Short text').fill('Warm');
      await admin.field('Section').selectOption('food');
      await admin.field('Price in dollars').fill('5');
      await admin.field('What’s in it, 1: Ingredient').fill('wheat bread, butter');
      await page.getByRole('button', { name: 'Add a step' }).click();
      await admin.field('How you make it, 1: Step').fill('Toast it.');

      const notAPicture = { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('no') };
      await page.setInputFiles('#editor .file', notAPicture);
      await page.waitForSelector('#editor-form .error:has-text("does not open")');
      await page.setInputFiles('#editor .file', PICTURE);
      await page.waitForSelector('#editor .picture-field img');

      await page.click('#editor-preview');
      const frame = page.frameLocator('#preview iframe');
      await frame.locator('#food-list li', { hasText: 'Honey toast' }).waitFor();
      const saved = await page.request.get(`${server.url}/api/content`);
      assert.ok(!(await saved.text()).includes('Honey toast'), 'a preview does not save');
      await page.click('#preview-close');
      await admin.save();

      await openShop('menu');
      await shop.locator('#food-list li', { hasText: 'Honey toast' }).click();
      assert.ok(await shop.isVisible('#detail-picture image'));
      assert.match(await inShop.text('#detail-body'), /wheat bread/);
    });

    await t.test('leave without saving', async () => {
      await admin.edit('Cat biscuits');
      await admin.field('Name').fill('x');
      await page.click('#editor-cancel');
      assert.equal(await page.textContent('#editor-cancel'), 'Leave without saving');
      await page.click('#editor-cancel');
      assert.ok(await admin.row('Cat biscuits').isVisible());
    });

    await t.test('delete and undo', async () => {
      await admin.edit('Honey toast');
      await page.click('#editor-delete');
      await page.click('#editor-delete');
      await admin.editorClosed();
      assert.equal(await admin.rows(), 28);
      await page.click('#notice button');
      await page.waitForFunction(() => document.querySelectorAll('#list li').length === 29);
    });

    await t.test('change, move and hide products', async () => {
      await admin.tab('Store');
      await admin.edit('Strawberry jam');
      await admin.field('Sizes or colours, 1: Price').fill('9.5');
      await admin.save();
      await admin
        .row('House beans')
        .getByRole('button', { name: /Move .* down/ })
        .click();
      await page.waitForSelector('#list li:first-child:has-text("Strawberry")');
      await admin.edit('Black tea');
      await admin.field('Show in the shop').uncheck();
      await admin.save();

      await openShop('store');
      assert.equal(await shop.locator('#store-list li').count(), 5);
      assert.match(await shop.locator('#store-list li').first().textContent(), /^from \$9\.50Strawberry/);
      await inShop.buy('jam');
      assert.equal(await inShop.text('#sum-items'), '$9.50');
    });

    await t.test('change a cat', async () => {
      await admin.tab('Cats');
      await admin.edit('Miso');
      await admin.field('Name').fill('Mochi');
      await page.setInputFiles('#editor .file >> nth=1', PICTURE);
      await page.waitForSelector('#editor .picture-field img');
      await admin.save();
      await openShop('about');
      await shop.click('[data-cat=Miso]');
      assert.equal(await inShop.text('#detail-name'), 'Mochi');
      assert.equal(await shop.locator('.album image').count(), 1);
    });

    await t.test('change the pages', async () => {
      await admin.tab('Pages and hours');
      await admin.field('Drinks on show').selectOption('summer');
      await admin.field('Delivery price in dollars').fill('6');
      await admin.field('Opening hours, 1: Times').fill('6 am – 9 pm');
      await admin.field('Big title').fill('');
      await page.click('#pages-form .primary');
      assert.match(await page.textContent('#pages-form .form-footer .error'), /Big title/);
      await admin.field('Big title').fill('Nap first, coffee second');
      await page.click('#pages-form .primary');
      await notice('pages are saved');

      await openShop('home');
      assert.equal(await inShop.text('.hero h1'), 'Nap first, coffee second');
      assert.equal(await inShop.text('#home-season-title'), 'Our summer drinks');
      assert.match(await inShop.text('#opening-hours'), /6 am – 9 pm/);
      await shop.click('#basket-button');
      assert.equal(await inShop.text('#sum-delivery'), '$6.00');
    });

    await t.test('nothing is lost when the sign-in runs out', async () => {
      await page.context().clearCookies();
      await admin.field('Big title').fill('Still here');
      await page.click('#pages-form .primary');
      await page.waitForSelector('#relogin[open]');
      await page.fill('#relogin-email', ACCOUNTS.admin.email);
      await page.fill('#relogin-password', ACCOUNTS.admin.password);
      await page.click('#relogin-form .primary');
      await page.waitForSelector('#relogin', { state: 'hidden' });
      await page.waitForFunction(() => !document.getElementById('app').inert);
      await openShop('home');
      assert.equal(await inShop.text('.hero h1'), 'Still here');
    });

    await t.test('signing out', async () => {
      await page.click('#sign-out');
      await page.waitForSelector('#login', { state: 'visible' });
      assert.ok(await page.isHidden('#app'));
      await page.reload();
      await page.waitForSelector('#login', { state: 'visible' });
    });

    noProblems(page);
    noProblems(shop);
  });
}

test('the demo without a server uses the test account', async () => {
  const page = await openPage({ url: fileUrl('admin.html') });
  const admin = adminSteps(page);
  await page.fill('#login-email', ACCOUNTS.admin.email);
  await page.fill('#login-password', 'wrong');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#login-error:has-text("not right")');
  await page.click('#use-test-account');
  await page.keyboard.press('Enter');
  assert.equal(await admin.rows(), 28);
  assert.ok(await page.isVisible('#demo-bar'));

  await admin.edit('Latte');
  await admin.field('Name').fill('Demo latte');
  await admin.save();
  await page.reload();
  assert.ok(await admin.row('Demo latte').isVisible(), 'still signed in, and the change is kept');

  await page.click('#demo-reset');
  assert.equal(await page.locator('#list li', { hasText: 'Demo latte' }).count(), 0);
  await page.click('#notice button');
  await page.waitForSelector('#list li:has-text("Demo latte")');

  await page.click('#sign-out');
  assert.ok(await page.isVisible('#login'));
  await page.reload();
  assert.ok(await page.isVisible('#login'), 'signed out for good');
  noProblems(page);
});

test('npm run demo offers the test account', async (t) => {
  const server = await startServer({ args: ['--demo'], env: { ADMIN_PASSWORD: '' } });
  t.after(() => server.stop());
  const page = await openPage({ url: `${server.url}/admin` });
  await page.click('#use-test-account');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#list li');
  assert.ok(await page.isHidden('#demo-bar'), 'changes are saved on the server');
  noProblems(page);
});
