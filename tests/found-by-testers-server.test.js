// Bugs that testers found in the admin page and the server. Each test does what the tester did.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const {
  ACCOUNTS,
  PICTURE,
  ROOT,
  adminSteps,
  createClient,
  startServer,
  tempFolder,
  useBrowser,
} = require('./helpers');

const openPage = useBrowser();

async function withServer(options, run) {
  const server = await startServer(options);
  const owner = createClient(server.url);
  try {
    return await run({ ...server, owner });
  } finally {
    await server.stop();
  }
}

/** fetch() does not let a test choose the Host header or see the compressed bytes. */
function request(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const call = http.request(url, { method, headers }, (answer) => {
      const chunks = [];
      answer.on('data', (chunk) => chunks.push(chunk));
      answer.on('end', () =>
        resolve({ status: answer.statusCode, headers: answer.headers, bytes: Buffer.concat(chunks) }),
      );
    });
    call.on('error', reject);
    call.end(body);
  });
}

async function openAdmin(server, options) {
  const page = await openPage({ url: `${server.url}/admin`, ...options });
  const admin = adminSteps(page);
  await admin.signIn();
  return { page, admin };
}

async function deleteItem(page, admin, name) {
  await admin.edit(name);
  await page.click('#editor-delete');
  await page.waitForSelector('#editor-delete:enabled');
  await page.click('#editor-delete');
  await admin.editorClosed();
}

// ---------- the admin page ----------

test('Undo still works after another owner has saved', () =>
  withServer({}, async (server) => {
    await server.owner.signIn();
    const { page, admin } = await openAdmin(server);
    await deleteItem(page, admin, 'Latte');
    await server.owner.edit((content) => (content.shop.town = 'New Town'));
    await page.click('#notice button');
    await page.waitForSelector('text=It is back');
    const content = (await server.owner.call('GET', '/api/content')).json;
    assert.ok(content.menu.some((dish) => dish.id === 'latte'));
    assert.equal(content.shop.town, 'New Town', 'the other change is kept');
  }));

test('a new product does not take the id of a deleted one', () =>
  withServer({}, async (server) => {
    const { page, admin } = await openAdmin(server);
    await admin.tab('Store');
    await deleteItem(page, admin, 'Sleepy mug');
    await page.click('text="Add a product"');
    await admin.field('Name').fill('Mug');
    await admin.field('Short text').fill('Big');
    await admin.field('Price in dollars').fill('45');
    await admin.save();
    const { goods } = (await server.owner.call('GET', '/api/content')).json;
    assert.match(goods.at(-1).id, /^mug-[a-z0-9]{4}$/);
  }));

test('trying the basket in the preview leaves the real one alone', () =>
  withServer({}, async (server) => {
    const { page } = await openAdmin(server);
    await page.evaluate(() => localStorage.clear());
    await page.click('#view-shop');
    const shop = page.frameLocator('#preview iframe');
    await shop.locator('.view:not([hidden]) nav a:text("Store")').click();
    await shop.locator('[data-product=mug]').click();
    await shop.locator('#detail .buy-row .button').click();
    assert.equal(await shop.locator('#basket-lines li').count(), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('catnap-basket-v2')), null);
  }));

test('the admin page has a main title, and hidden dishes can be read', () =>
  withServer({}, async (server) => {
    await server.owner.signIn();
    await server.owner.edit((content) => (content.menu.find((dish) => dish.id === 'latte').show = false));
    const { page, admin } = await openAdmin(server);
    assert.equal(await page.locator('#app h1').textContent(), 'Catnap admin');
    const name = admin.row('Latte').locator('b');
    assert.equal(await name.evaluate((element) => getComputedStyle(element).opacity), '1');
  }));

// ---------- another site ----------

test('another site cannot show the shop with its own prices', async (t) => {
  const dist = path.join(ROOT, 'dist');
  const plainHost = http.createServer((call, answer) => {
    const file = path.join(dist, new URL(call.url, 'http://x').pathname);
    if (fs.existsSync(file)) fs.createReadStream(file).pipe(answer);
    else answer.end('<p>Another site</p>');
  });
  await new Promise((resolve) => plainHost.listen(0, resolve));
  t.after(() => {
    plainHost.closeAllConnections();
    plainHost.close();
  });
  const content = structuredClone(require('../src/content.json'));
  content.shop.heroTitle = 'False words';
  const { port } = plainHost.address();
  // For a browser, 127.0.0.1 and localhost are two sites.
  const page = await openPage({ url: `http://127.0.0.1:${port}/other.html` });
  await page.evaluate(
    ([name, src]) => document.body.append(Object.assign(document.createElement('iframe'), { name, src })),
    [`catnap-preview:${JSON.stringify(content)}`, `http://localhost:${port}/index.html`],
  );
  const title = page.frameLocator('iframe').locator('[data-text=heroTitle]');
  await title.waitFor();
  assert.equal(await title.textContent(), 'Stay until the cats wake up');
  await page.close();
});

// ---------- the server ----------

const login = (url, headers, account = ACCOUNTS.admin) =>
  request(`${url}/api/login`, {
    method: 'POST',
    headers: { Origin: url, ...headers },
    body: JSON.stringify(account),
  });

test('one IPv6 network has five tries, other visitors keep theirs', () =>
  withServer({ env: { TRUST_PROXY: '1', ADMIN_PASSWORD: 'a-long-password' } }, async ({ url }) => {
    const tryFrom = async (address) =>
      (await login(url, { 'X-Forwarded-For': address }, { email: 'a@b.cc', password: 'wrong' })).status;
    for (let i = 1; i <= 5; i += 1) assert.equal(await tryFrom(`2001:db8:1:2::${i}`), 401);
    assert.equal(await tryFrom('2001:0DB8:1:2:ffff::9'), 429, 'the same network, written another way');
    assert.equal(await tryFrom('2001:db8:1:3::1'), 401, 'another network');
    assert.equal(await tryFrom('::ffff:10.0.0.1'), 401);
    assert.equal(await tryFrom('::ffff:10.0.0.2'), 401);
  }));

test('HTTPS=1 tells browsers to stay on HTTPS', async () => {
  await withServer({ env: { HTTPS: '1' } }, async ({ url }) =>
    assert.match((await request(url)).headers['strict-transport-security'], /max-age=31536000/),
  );
  await withServer({}, async ({ url }) =>
    assert.equal((await request(url)).headers['strict-transport-security'], undefined),
  );
});

test('a request with no Origin and an empty Host is refused', () =>
  withServer({}, async ({ url }) => {
    const answer = await new Promise((resolve) => {
      const socket = net.connect(new URL(url).port, '127.0.0.1');
      socket.once('data', (data) => {
        resolve(String(data));
        socket.destroy();
      });
      socket.write('POST /api/logout HTTP/1.1\r\nHost:\r\nContent-Length: 0\r\n\r\n');
    });
    assert.match(answer, /^HTTP\/1\.1 403/);
  }));

test('the demo only answers to this computer', () =>
  withServer({ args: ['--demo'] }, async ({ url }) => {
    assert.equal((await login(url)).status, 200);
    const elsewhere = { Host: 'cafe.example', Origin: 'http://cafe.example' };
    assert.equal((await login(url, elsewhere)).status, 403);
    assert.equal((await login(url, { 'X-Forwarded-For': '203.0.113.9' })).status, 403, 'a tunnel');
  }));

test('texts are compressed, and not sent again when nothing changed', () =>
  withServer({}, async ({ url }) => {
    const zipped = { 'Accept-Encoding': 'gzip' };
    for (const file of ['/', '/shop.js', '/shop-styles.css']) {
      const plain = await request(url + file);
      const small = await request(url + file, { headers: zipped });
      assert.equal(small.headers['content-encoding'], 'gzip');
      assert.ok(small.bytes.length < plain.bytes.length / 2);
      assert.ok(zlib.gunzipSync(small.bytes).equals(plain.bytes));
    }
    const tag = (await request(`${url}/shop.js`)).headers.etag.replace('W/', '');
    for (const known of [tag, `W/${tag}`, `"other", ${tag}`]) {
      const answer = await request(`${url}/shop.js`, { headers: { 'If-None-Match': known } });
      assert.equal(answer.status, 304, known);
    }
    const other = await request(`${url}/shop.js`, { headers: { 'If-None-Match': '"other"' } });
    assert.equal(other.status, 200);
  }));

test('a page shows new content at once, compressed or not', () =>
  withServer({}, async ({ url, owner }) => {
    const read = async () =>
      String(
        zlib.gunzipSync((await request(url, { headers: { 'Accept-Encoding': 'gzip' } })).bytes),
      ).includes('New Town');
    assert.equal(await read(), false);
    await owner.signIn();
    await owner.edit((content) => (content.shop.town = 'New Town'));
    assert.equal(await read(), true);
  }));

test('a picture goes away a day after nothing uses it', async () => {
  const folder = tempFolder();
  await withServer({ dataFolder: folder }, async ({ owner }) => {
    await owner.signIn();
    const { image } = (await owner.call('POST', '/api/images', fs.readFileSync(PICTURE))).json;
    const file = path.join(folder, image);
    const makeOld = () => fs.utimesSync(file, 1, 1);
    const save = (picture) => owner.edit((content) => (content.menu[0].image = picture));

    await save(image);
    makeOld();
    await save(''); // this moment counts as its last use
    await save('');
    await save('');
    assert.ok(fs.existsSync(file), 'kept for a day, for Undo');

    await save(image);
    makeOld();
    await save(image);
    assert.ok(fs.existsSync(file), 'in use');

    await save('');
    await save('');
    makeOld();
    await save('');
    assert.equal(fs.existsSync(file), false);
  });
  fs.rmSync(folder, { recursive: true });
});

test('the longest texts fit, also in letters such as ế', () =>
  withServer({}, async ({ owner }) => {
    await owner.signIn();
    const content = (await owner.call('GET', '/api/content')).json;
    const padded = Buffer.from(JSON.stringify(content).padEnd(3_500_000));
    assert.equal((await owner.call('PUT', '/api/content', padded)).status, 200);
  }));
