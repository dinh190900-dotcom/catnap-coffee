// What the third round found in the admin page: slips of the hand, Undo, and two owners at work.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PICTURE, adminSteps, createClient, startServer, tempFolder, useBrowser } = require('./helpers');

const openPage = useBrowser();

/** Opens the admin page of a new shop. `other` is a second owner, who uses the API. */
async function withAdmin(run, options) {
  const server = await startServer();
  try {
    const other = createClient(server.url);
    await other.signIn();
    const page = await openPage({ url: `${server.url}/admin`, ...options });
    const admin = adminSteps(page);
    await admin.signIn();
    await run({ page, admin, other, server });
    assert.deepEqual(page.problems, []);
  } finally {
    await server.stop();
  }
}

const contentOf = async (client) => (await client.call('GET', '/api/content')).json;
const undo = (page) => page.click('#notice .text-button');
const notice = (page, words) => page.waitForSelector(`#notice:has-text("${words}")`);

async function deleteItem(page, admin, name) {
  await admin.edit(name);
  await page.click('#editor-delete');
  await page.click('#editor-delete');
  await admin.editorClosed();
}

test('a price that is far from the old one is asked about once', () =>
  withAdmin(async ({ page, admin, other }) => {
    await admin.edit('Latte');
    await admin.field('Price in dollars').fill('0');
    await page.click('#editor-save');
    assert.match(await admin.error(), /must be more than 0/);
    await admin.field('Price in dollars').fill('480');
    await page.dblclick('#editor-save', { force: true });
    assert.equal(await admin.error(), 'Latte was $4.50. Change it to $480.00?');
    assert.equal((await contentOf(other)).menu.find((dish) => dish.name === 'Latte').price, 4.5);
    await admin.field('Price in dollars').fill('4.80');
    assert.equal(await page.textContent('#editor-save'), 'Save');
    await admin.save();
    await admin.edit('Latte');
    await admin.field('Price in dollars').fill('48');
    await page.click('#editor-save');
    await admin.save();
    assert.match(await admin.row('Latte').textContent(), /\$48\.00/);
  }));

test('a second press on the same arrow moves the same dish', () =>
  withAdmin(async ({ page, admin }) => {
    const names = async () =>
      (await page.locator('#list .list').first().locator('b').allTextContents()).slice(0, 3);
    const [first, second, third] = await names();
    const arrow = await admin.row(first).getByRole('button', { name: /down/ }).boundingBox();
    const press = () => page.mouse.click(arrow.x + arrow.width / 2, arrow.y + arrow.height / 2);
    await press();
    await page.waitForSelector('.just-moved');
    assert.deepEqual(await names(), [second, first, third]);
    await press();
    await page.waitForTimeout(300);
    assert.notDeepEqual(await names(), [first, second, third], 'the move was not taken back');
  }));

test('Undo stays until it is closed, and goes away at sign-out', () =>
  withAdmin(async ({ page, admin }) => {
    await page.clock.install();
    await deleteItem(page, admin, 'Cat biscuits');
    await page.clock.fastForward(120_000);
    await undo(page);
    await notice(page, 'It is back');
    await deleteItem(page, admin, 'Cat biscuits');
    await page.click('#sign-out');
    await page.waitForSelector('#login-email');
    assert.ok(await page.isHidden('#notice'));
  }));

test('the old words of the pages come back with Undo, and later work of someone else stays', () =>
  withAdmin(async ({ page, admin, other }) => {
    await admin.tab('Pages and hours');
    await admin.field('Big title').fill('Happy Tet');
    await page.click('#pages-form .primary');
    await notice(page, 'The pages are saved');
    await other.edit((content) => (content.shop.fee = 7));
    await undo(page);
    await notice(page, 'It is back');
    const { shop } = await contentOf(other);
    assert.equal(shop.heroTitle, 'Stay until the cats wake up');
    assert.equal(shop.fee, 7);
    assert.equal(await admin.field('Delivery price in dollars').inputValue(), '7');
  }));

test('after Undo, the pages form does not hold old words of someone else', () =>
  withAdmin(async ({ page, admin, other }) => {
    await deleteItem(page, admin, 'Cat biscuits');
    await admin.tab('Pages and hours');
    await other.edit((content) => (content.shop.fee = 7));
    await undo(page);
    await notice(page, 'It is back');
    await admin.field('Big title').fill('Good morning');
    await page.click('#pages-form .primary');
    await notice(page, 'The pages are saved');
    assert.equal((await contentOf(other)).shop.fee, 7);
  }));

test('an Undo that did not fit shows the newest list, and works when there is room', () =>
  withAdmin(async ({ page, admin, other }) => {
    const copies = (content, count) =>
      Array.from({ length: count }, (_, i) => ({ ...content.cats[1], id: `x${i}`, name: `Extra ${i}` }));
    await other.edit((content) => content.cats.push(...copies(content, 24 - content.cats.length)));
    await page.reload();
    await admin.tab('Cats');
    await deleteItem(page, admin, 'Miso');
    await other.edit((content) => content.cats.push({ ...content.cats[1], id: 'late', name: 'Late cat' }));
    await undo(page);
    await notice(page, 'can have up to 24');
    assert.ok(await admin.row('Late cat').isVisible());
    await other.edit((content) => (content.cats = content.cats.filter((cat) => cat.id !== 'late')));
    await undo(page);
    await notice(page, 'It is back');
    assert.ok(await admin.row('Miso').isVisible());
  }));

test('Most loved has three places, in the order that the owner chooses', () =>
  withAdmin(async ({ page, admin, other, server }) => {
    const shelf = async () => {
      const shop = await openPage({ url: `${server.url}/#menu` });
      const names = await shop.locator('#loved-list b').allTextContents();
      await shop.close();
      return names;
    };
    const [first, second, third] = await shelf();
    await admin.edit(third);
    await admin.field('Most loved').selectOption('First');
    await admin.save();
    assert.deepEqual(await shelf(), [third, second, first]);

    await deleteItem(page, admin, third);
    await other.edit((content) => (content.menu.find((dish) => dish.name === 'Latte').loved = 1));
    await undo(page);
    await notice(page, 'is full now');
    assert.deepEqual(await shelf(), ['Latte', second, first]);
  }));

test('in December, the preview of a winter drink has the Christmas look', () =>
  withAdmin(
    async ({ page, admin, other }) => {
      const drink = (await contentOf(other)).menu.find((dish) => dish.section === 'winter');
      await admin.edit(drink.name);
      await page.click('#editor-preview');
      await page
        .frameLocator('#preview iframe')
        .locator('#menu-season-title:text("Christmas drinks")')
        .waitFor();
    },
    { date: '2026-12-22' },
  ));

test('after a repair, the pictures of the damaged version stay for a day', async () => {
  const dataFolder = tempFolder();
  let server = await startServer({ dataFolder });
  const owner = createClient(server.url);
  await owner.signIn();
  await owner.edit((content) => (content.shop.fee = 6)); // so there is a version to go back to
  const { image } = (await owner.call('POST', '/api/images', fs.readFileSync(PICTURE))).json;
  await owner.edit((content) => (content.menu[0].image = image));
  await server.stop();
  const twoDaysAgo = Date.now() / 1000 - 2 * 86400;
  fs.utimesSync(path.join(dataFolder, image), twoDaysAgo, twoDaysAgo);
  fs.writeFileSync(path.join(dataFolder, 'content.json'), '{ damaged');
  server = await startServer({ dataFolder });
  assert.ok(fs.existsSync(path.join(dataFolder, image)));
  await server.stop();
  fs.rmSync(dataFolder, { recursive: true });
});
