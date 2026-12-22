// Signing in, joining, vouchers and "Clear all".
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ACCOUNTS, SIZES, fileUrl, noProblems, shopSteps, useBrowser } = require('./helpers');

const openPage = useBrowser();
const STORE = fileUrl('index.html#store').replace('%23', '#');
const CHRISTMAS = '2026-12-22';

for (const [name, size] of Object.entries({ ...SIZES, 'small phone': { width: 360, height: 740 } })) {
  test(`sign in and use vouchers on a ${name}`, async () => {
    const page = await openPage({ size, url: STORE, date: CHRISTMAS });
    const { text, openAccount, submit, buy, useVoucher, windowsClosed } = shopSteps(page);
    const total = () => text('#sum-total');
    const voucherError = () => text('#voucher-code-error');
    const chooseVoucher = (code) => page.click(`#voucher-list button:has-text("${code}")`);

    await openAccount();
    await submit('#sign-in-form');
    assert.match(await text('#sign-in-email-error'), /Type/);
    await page.fill('#sign-in-email', 'new@example.com');
    await submit('#sign-in-form');
    assert.match(await text('#sign-in-email-error'), /No card/);
    await page.click('#guest-button');
    assert.ok(await page.isHidden('#account'));
    await windowsClosed();

    await buy('jam', { options: ['200 g'], quantity: 2 });
    assert.ok(await page.isVisible('#voucher-guest'), 'guests are told about vouchers');
    assert.ok(await page.isHidden('#voucher-form'));
    await page.click('#basket-clear');
    assert.ok(await page.isVisible('#basket-empty'));
    assert.ok(await page.isHidden('#basket-count'));
    await page.click('#basket-undo');
    assert.equal(await text('#sum-items'), '$16');

    await page.click('#voucher-sign-in');
    await page.click('#sign-in-test');
    assert.equal(await page.inputValue('#sign-in-email'), ACCOUNTS.member.email);
    await page.fill('#sign-in-email', ` ${ACCOUNTS.member.email.toUpperCase()} `);
    await submit('#sign-in-form');
    assert.ok(await page.isVisible('#voucher-form'), 'back in the basket as a member');

    await useVoucher('xyz');
    assert.match(await voucherError(), /don’t know/);
    await useVoucher('xmas5');
    assert.match(await voucherError(), /\$14 more/);
    await useVoucher('purr10');
    assert.equal(await text('#sum-discount'), '−$1.60');
    assert.equal(await total(), '$19.40', '16 − 1.60 + 5');
    await chooseVoucher('NAPTIME');
    assert.equal(await total(), '$16', 'one voucher at a time');
    await page.click('#voucher-remove');
    assert.equal(await total(), '$21');

    for (let i = 0; i < 2; i += 1) await page.click('#basket-lines .stepper button:last-child');
    await chooseVoucher('XMAS5');
    assert.equal(await total(), '$32', '32 − 5 + 5');
    await page.click('#basket-lines .stepper button:first-child');
    assert.match(await voucherError(), /taken off/);
    assert.equal(await total(), '$29');

    await chooseVoucher('PURR10');
    await page.reload();
    await page.click('#basket-button');
    assert.equal(await total(), '$26.60', 'the voucher is kept');
    await page.click('#basket-continue');
    assert.equal(await page.inputValue('#delivery-name'), ACCOUNTS.member.name);
    await page.fill('#delivery-address', '8 Mill Road');
    await page.fill('#delivery-phone', '555010022');
    await submit('#delivery-form');
    await page.click('#order-close');
    await buy('mug');
    await useVoucher('PURR10');
    assert.match(await voucherError(), /already used/);
    await page.click('#basket-close');

    await openAccount();
    await page.click('#sign-out');
    assert.equal(await text('#basket-count'), '1', 'signing out keeps the basket');
    noProblems(page);
  });

  test(`join on a ${name}`, async () => {
    const page = await openPage({ size, url: STORE });
    const { text, openAccount, submit } = shopSteps(page);

    await openAccount();
    await page.click('#account-join');
    await page.waitForFunction(() => document.activeElement.id === 'join-name');
    const top = await page.evaluate(() => document.activeElement.getBoundingClientRect().top);
    assert.ok(top < size.height, 'the link scrolls to the form');

    await submit('#join-form');
    assert.equal(await page.locator('#join-form .error:not(:empty)').count(), 2);
    await page.fill('#join-name', 'Linh');
    await page.fill('#join-email', 'sam@');
    await submit('#join-form');
    assert.match(await text('#join-email-error'), /Check/);
    await page.fill('#join-email', ACCOUNTS.member.email);
    await submit('#join-form');
    assert.match(await text('#join-email-error'), /already/);

    await page.fill('#join-email', 'linh@example.com');
    await page.click('#favourite-list label:nth-child(4)');
    assert.equal(await text('#card-name'), 'Linh', 'the card fills in');
    assert.equal(await text('#card-favourite'), 'Ash');
    await submit('#join-form');
    assert.equal(await text('#joined-title'), 'Welcome, Linh');
    assert.equal(await text('.view:not([hidden]) .account-label'), 'Linh');
    noProblems(page);
  });
}
