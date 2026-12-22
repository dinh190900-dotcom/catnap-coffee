// The menu for each season, the cats, and the patterns behind the shelves.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SIZES, fileUrl, fitsWidth, noProblems, shopSteps, useBrowser } = require('./helpers');

const openPage = useBrowser();
const SHOP = fileUrl('index.html');

const DATES = {
  '2026-12-22': ['Christmas drinks', 'Our Christmas drinks'],
  '2027-01-10': ['Winter drinks', 'Our winter drinks'],
  '2026-04-10': ['Spring drinks', 'Our spring drinks'],
  '2026-07-10': ['Summer drinks', 'Our summer drinks'],
  '2026-10-10': ['Autumn drinks', 'Our autumn drinks'],
};

for (const [date, [menuTitle, homeTitle]] of Object.entries(DATES)) {
  for (const size of [SIZES.phone, SIZES.desktop]) {
    test(`drinks on ${date} at ${size.width} px`, async () => {
      const page = await openPage({ size, date, url: `${SHOP}#menu` });
      const { text } = shopSteps(page);
      assert.equal(await text('#menu-season-title'), menuTitle);
      assert.equal(await text('#home-season-title'), homeTitle);
      assert.ok(await fitsWidth(page));

      const drinks = await page.locator('#menu-season-list [data-dish]').all();
      assert.equal(drinks.length, 4);
      let labelled = 0;
      for (const drink of drinks) {
        await drink.click();
        assert.ok(await text('#detail-price'));
        if (await page.locator('#detail-picture text').count()) labelled += 1;
        const inside = await page.evaluate(() => {
          const right = (element) => element.getBoundingClientRect().right;
          const picture = document.getElementById('detail-picture');
          return [...picture.querySelectorAll('text')].every((label) => right(label) <= right(picture) - 4);
        });
        assert.ok(inside, 'the labels fit');
        await page.keyboard.press('Escape');
      }
      assert.ok(labelled >= 3, 'every drink in a glass has labels');
      noProblems(page);
    });
  }
}

for (const [name, size] of Object.entries(SIZES)) {
  test(`cat profiles on a ${name}`, async () => {
    const page = await openPage({ size, url: `${SHOP}#about` });
    const { text } = shopSteps(page);
    for (const cat of ['Miso', 'Peach', 'Clover', 'Ash', 'Sugar', 'Bean']) {
      await page.click(`[data-cat=${cat}]`);
      assert.equal(await text('#detail-name'), cat);
      assert.equal(await page.locator('.album figure').count(), 3);
      assert.equal(await page.locator('.visitor-notes li').count(), 2);
      await page.keyboard.press('Escape');
    }
    noProblems(page);
  });
}

for (const width of [360, 390, 768, 1280, 1600]) {
  test(`patterns stay clear of the words at ${width} px`, async () => {
    const page = await openPage({ size: { width, height: 800 }, url: SHOP });
    await page.waitForSelector('.pattern > g', { state: 'attached' });
    const { shapes, touching } = await page.evaluate(() => {
      const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      let shapes = 0;
      let touching = 0;
      for (const pattern of document.querySelectorAll('.view:not([hidden]) .pattern')) {
        const drawn = [...pattern.querySelectorAll(':scope > g')].map((g) => g.getBoundingClientRect());
        shapes += drawn.length;
        for (const words of pattern.parentNode.querySelectorAll('h2, p, b, small')) {
          const range = document.createRange();
          range.selectNodeContents(words);
          for (const line of range.getClientRects()) {
            touching += drawn.filter((shape) => overlap(shape, line)).length;
          }
        }
      }
      return { shapes, touching };
    });
    assert.ok(shapes > 20, `only ${shapes} shapes`);
    assert.equal(touching, 0);
    noProblems(page);
  });
}
