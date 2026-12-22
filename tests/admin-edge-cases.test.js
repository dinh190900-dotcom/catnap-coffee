// Things that testers broke once: slow saves, double clicks, lost sign-ins, odd names.
const { after, afterEach, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const {
  ACCOUNTS,
  PICTURE,
  SIZES,
  adminSteps,
  createClient,
  noProblems,
  startServer,
  useBrowser,
  wait,
} = require('./helpers');

const openPage = useBrowser();
let server;
let owner;
let firstContent;
let page;
let admin;

before(async () => {
  server = await startServer();
  owner = createClient(server.url);
  await owner.signIn();
  firstContent = (await owner.call('GET', '/api/content')).json;
});
after(() => server.stop());

beforeEach(async () => {
  await owner.edit((content) =>
    Object.assign(content, structuredClone({ ...firstContent, rev: content.rev })),
  );
  page = await openPage({ size: SIZES.phone, url: `${server.url}/admin` });
  admin = adminSteps(page);
  await admin.signIn();
});
afterEach(() => noProblems(page));

const slowDown = (pattern, milliseconds) =>
  page.route(pattern, async (route) => {
    await wait(milliseconds);
    await route.continue();
  });

test('Save waits for a picture that is still being added', async () => {
  await slowDown('**/api/images', 700);
  await admin.edit('Latte');
  await page.setInputFiles('#editor .file', PICTURE);
  await page.waitForSelector('text=Adding…');
  await page.click('#editor-save');
  assert.match(await admin.error(), /still being added/);
  await page.waitForSelector('#editor .picture-field img');
  await admin.save();
  assert.equal(await admin.row('Latte').locator('img').count(), 1);
});

test('two pictures survive a sign-in that ran out', async () => {
  await admin.tab('Cats');
  await admin.edit('Miso');
  await page.context().clearCookies();
  await page.setInputFiles('#editor .file >> nth=0', PICTURE);
  await page.setInputFiles('#editor .file >> nth=1', PICTURE);
  await page.waitForSelector('#relogin[open]');
  await wait(300); // both uploads must be waiting
  await page.fill('#relogin-email', ACCOUNTS.admin.email);
  await page.fill('#relogin-password', ACCOUNTS.admin.password);
  await page.click('#relogin-form .primary');
  await page.waitForFunction(() => document.querySelectorAll('#editor .picture-field img').length === 2);
  await admin.save();
});

test('Esc during a save that fails keeps the changes', async () => {
  await admin.edit('Latte');
  await admin.field('Short text').fill('Slow');
  await page.route('**/api/content', async (route) => {
    await wait(400);
    await route.abort();
  });
  await page.click('#editor-save');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.waitForSelector('#editor-error:has-text("does not answer")');
  assert.ok(await page.isVisible('#editor'));
  assert.equal(await admin.field('Short text').inputValue(), 'Slow');
  await page.unroute('**/api/content');
  await admin.save();
});

test('nothing can be typed while saving, and Enter saves', async () => {
  await slowDown('**/api/content', 300);
  await admin.edit('Latte');
  await admin.field('Short text').fill('Now');
  await page.keyboard.press('Enter');
  await page.keyboard.type('lost?');
  await admin.editorClosed();
  assert.equal(await admin.row('Latte').locator('small').textContent(), 'Now');
});

test('a double click on an arrow is one move', async () => {
  await slowDown('**/api/content', 300);
  await admin.row('Latte').locator('.move-button').last().dblclick();
  await wait(900);
  assert.ok(await page.isHidden('#notice'), 'no message about another change');
  assert.match(await page.locator('#list li').nth(1).textContent(), /^Latte/);
});

test('deleting asks first, and a double tap is not an answer', async () => {
  await admin.edit('Latte');
  await page.locator('#editor-delete').dblclick({ force: true });
  assert.equal(await page.textContent('#editor-delete'), 'Yes, delete it');
  await wait(200);
  assert.ok(await page.isVisible('#editor'));
  await page.click('#editor-delete');
  await admin.editorClosed();

  await page.reload();
  await page.getByRole('button', { name: 'Add a dish' }).click();
  const drawings = await admin.field('Drawing').locator('option').allTextContents();
  assert.ok(drawings.includes('Drawing: Latte'), 'its drawing can still be chosen');
});

test('an Undo that fails can be tried again', async () => {
  await admin.tab('Cats');
  await admin.edit('Bean');
  await page.click('#editor-delete');
  await page.click('#editor-delete');
  await admin.editorClosed();
  await page.route('**/api/content', (route) => route.abort());
  await page.click('#notice button');
  await page.waitForSelector('#notice:has-text("Try Undo again")');
  await page.unroute('**/api/content');
  await page.click('#notice button');
  await page.waitForFunction(() => document.querySelectorAll('#list li').length === 6);
});

test('a new cat has no borrowed photos', async () => {
  await admin.tab('Cats');
  await page.getByRole('button', { name: 'Add a cat' }).click();
  assert.equal(await page.locator('#editor .picture-field .thumb svg').count(), 1);
});

test('a fourth “Most loved” is explained, and a $ sign is fine', async () => {
  await admin.edit('Latte');
  await admin.field('Most loved').selectOption('First');
  await page.click('#editor-save');
  assert.match(await admin.error(), /Only three/);
  await admin.field('Most loved').selectOption('No');
  await admin.field('Price in dollars').fill('$5.50');
  await admin.save();
  assert.match(await admin.row('Latte').textContent(), /\$5\.50/);
});

test('missing boxes are named together, and odd names are fine', async () => {
  await page.getByRole('button', { name: 'Add a dish' }).click();
  await page.click('#editor-save');
  assert.match(await admin.error(), /Name.*Short text.*Price.*What’s in it/);
  await admin.field('Name').fill('Constructor');
  await admin.field('Short text').fill('Big');
  await admin.field('Price in dollars').fill('1500');
  await admin.field('What’s in it, 1: Ingredient').fill('milk');
  await page.getByRole('button', { name: 'Add a step' }).click();

  await page.click('#editor-preview');
  const dish = page.frameLocator('#preview iframe').locator('#coffee-list li', { hasText: 'Constructor' });
  await dish.waitFor();
  await wait(400);
  const { y } = await dish.boundingBox();
  assert.ok(y > 50 && y < SIZES.phone.height, 'the preview opens at the new dish');
  await page.click('#preview-close');
  await admin.save();
  assert.ok(await admin.row('Constructor').isVisible(), 'the empty step was dropped');
});

test('sizes and prices', async () => {
  await admin.tab('Store');
  await admin.edit('House beans');
  assert.ok(await admin.field('Price in dollars').isHidden(), 'each size has its own price');
  await admin.field('Sizes or colours, 2: Price').fill('abc');
  await page.click('#editor-save');
  const focused = await page.evaluate(() => document.activeElement.ariaLabel);
  assert.equal(focused, 'Sizes or colours, 2: Price', 'the wrong box is the one marked');
  await page.click('#editor-cancel');
  await page.click('#editor-cancel');

  await admin.edit('Sleepy mug');
  await page.getByRole('button', { name: 'Add a choice' }).first().click();
  assert.equal(await admin.field('Sizes or colours, 1: Price').inputValue(), '16', 'starts at the old price');
});

test('leaving the pages without saving', async () => {
  const error = () => page.textContent('#pages-form .form-footer .error');
  await admin.tab('Pages and hours');
  await admin.field('Opening hours, 1: Times').fill('9 to 5');
  await admin.tab('Menu');
  assert.match(await error(), /not saved/);
  await page.click('#pages-form .primary');
  await page.waitForSelector('#notice:has-text("pages are saved")');
  assert.equal(await error(), '');
});
