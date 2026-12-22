// A customer looks around, fills the basket and orders.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SIZES, fileUrl, fitsWidth, noProblems, shopSteps, useBrowser } = require('./helpers');

const openPage = useBrowser();
const SHOP = fileUrl('index.html');

for (const [name, size] of Object.entries(SIZES)) {
  test(`order from the store on a ${name}`, async () => {
    const page = await openPage({ size, url: SHOP });
    const { text, menuLink, submit, choose, buy, windowsClosed } = shopSteps(page);
    const total = () => text('#sum-total');

    assert.ok(await fitsWidth(page), 'home fits the width');

    await menuLink('Menu');
    assert.equal(await page.title(), 'Menu | Catnap Coffee');
    assert.equal(await page.locator('[data-view=menu] [data-dish]').count(), 19);
    assert.equal(
      await page.locator('[data-view=menu] [data-product]').count(),
      0,
      'dishes are not for sale here',
    );
    assert.ok(await fitsWidth(page), 'menu fits the width');

    await menuLink('Store');
    assert.ok(await fitsWidth(page), 'store fits the width');
    await page.click('#basket-button');
    assert.ok(await page.isVisible('#basket-empty'));
    await page.click('#basket-shop');

    await choose('beans', { options: ['500 g', 'Ground'], quantity: 2 });
    assert.equal(await text('#detail-price'), '$26');
    await page.click('#detail .buy-row .button');
    assert.equal(await text('#sum-items'), '$52');
    assert.equal(await text('#sum-delivery'), 'Free');
    assert.equal(await text('#basket-count'), '2');

    await page.click('#basket-close');
    await buy('bottle', { options: ['Pink'] });
    assert.equal(await total(), '$76');
    await page.click('[aria-label="Remove House beans"]');
    assert.equal(await total(), '$29', '24 and 5 for delivery');
    assert.match(await text('#free-delivery-hint'), /\$16/);

    await page.reload();
    assert.equal(await text('#basket-count'), '1', 'the basket is kept');
    await page.click('#basket-button');
    const more = '#basket-lines .stepper button:last-child';
    for (let i = 0; i < 9; i += 1) await page.click(more);
    assert.ok(await page.isDisabled(more), 'stops at 10');
    await page.click('#basket-close');
    await buy('bottle', { options: ['Pink'] });
    assert.match(await text('#detail .hint'), /up to 10/);
    await page.click('#detail-close');

    await page.click('#basket-button');
    await page.click('#basket-continue');
    await submit('#delivery-form');
    assert.equal(await page.locator('#delivery-form .error:not(:empty)').count(), 3);
    await page.fill('#delivery-name', 'Sam');
    await page.fill('#delivery-address', '8 Mill Road');
    await page.fill('#delivery-phone', '12');
    assert.match(await text('#delivery-phone-error'), /7 to 15/);
    await page.fill('#delivery-phone', '555 0100 22');
    await submit('#delivery-form');
    assert.ok(await page.isVisible('#order-done'));
    assert.ok(await page.isHidden('#basket-count'));
    await page.click('#order-close');

    await menuLink('About us');
    assert.ok(await fitsWidth(page), 'about fits the width');
    await windowsClosed();
    await page.goBack();
    await page.waitForSelector('[data-view=store]');
    await page.click('.view:not([hidden]) .logo');
    await page.click('[data-view=home] #home-goods-list a >> nth=1');
    await page.waitForSelector('[data-view=store]');
    noProblems(page);
  });
}
