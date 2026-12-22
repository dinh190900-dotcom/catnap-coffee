// The server on its own: sign-in, saving, wrong data, pictures, private files, recovery.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { ACCOUNTS, createClient, startServer, tempFolder } = require('./helpers');

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const bytes = (text) => new TextEncoder().encode(text);

/** Starts a server for one test and stops it afterwards. */
async function withServer(options, run) {
  const server = await startServer(options);
  try {
    return await run(createClient(server.url), server);
  } finally {
    await server.stop();
  }
}

test('signing in', () =>
  withServer({}, async ({ call, signIn }) => {
    const { email, password } = ACCOUNTS.admin;
    const wrong = [
      await signIn({ email, password: 'no' }),
      await signIn({ email: 'other@example.com', password }),
      await signIn({ password }),
    ];
    for (const answer of wrong) {
      assert.equal(answer.status, 401);
      assert.equal(
        answer.json.error,
        'That email or password is not right.',
        'never says which one is wrong',
      );
    }
    const elsewhere = await call('POST', '/api/login', ACCOUNTS.admin, { Origin: 'http://evil.example' });
    assert.equal(elsewhere.status, 403);
    assert.equal((await call('GET', '/api/me')).json.signedIn, false);

    const answer = await signIn({ email: ` ${email.toUpperCase()}`, password });
    assert.equal(answer.status, 200);
    assert.match(answer.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.equal((await call('GET', '/api/me')).json.signedIn, true);
    await call('POST', '/api/logout');
    assert.equal((await call('GET', '/api/me')).json.signedIn, false);
  }));

test('odd sign-in requests get a plain answer', () =>
  withServer({}, async ({ call }) => {
    const odd = { email: { toString: 1 }, password: ['x'] };
    assert.equal((await call('POST', '/api/login', odd)).status, 401);
    assert.equal((await call('POST', '/api/login', bytes('null'))).status, 401);
  }));

test('guessing is stopped after five tries', () =>
  withServer({}, async ({ signIn }) => {
    for (let i = 0; i < 5; i += 1) assert.equal((await signIn({ password: 'no' })).status, 401);
    assert.equal((await signIn()).status, 429);
  }));

test('behind a proxy, a stranger cannot lock the owner out', () =>
  withServer({ env: { TRUST_PROXY: '1', ADMIN_PASSWORD: 'another long password' } }, async ({ call }) => {
    const tryFrom = (address, password) =>
      call(
        'POST',
        '/api/login',
        { ...ACCOUNTS.admin, password },
        {
          Origin: 'https://catnap.example',
          'X-Forwarded-Host': 'catnap.example',
          'X-Forwarded-For': `9.9.9.9, ${address}`,
        },
      );
    for (let i = 0; i < 5; i += 1) await tryFrom('1.1.1.1', 'no');
    assert.equal((await tryFrom('1.1.1.1', 'no')).status, 429);
    assert.equal((await tryFrom('2.2.2.2', 'another long password')).status, 200);
  }));

test('the test account only works on this computer', async () => {
  await withServer({ args: ['--demo'], env: { ADMIN_PASSWORD: '' } }, async ({ call, signIn }) => {
    assert.equal((await signIn()).status, 200);
    assert.match((await call('GET', '/admin')).text, /data-test-accounts="true"/);
  });
  await withServer({}, async ({ call }) => {
    assert.match((await call('GET', '/admin')).text, /data-test-accounts="false"/);
  });

  const refused = [
    { args: ['--demo'], env: { HOST: '0.0.0.0' } },
    { args: ['--demo'], env: { TRUST_PROXY: '1' } },
    { env: { HOST: '0.0.0.0' } }, // the test password as the real one
    { env: { ADMIN_PASSWORD: 'short' } },
  ];
  for (const options of refused) {
    const server = await startServer(options);
    assert.equal(server.exitCode, 1, JSON.stringify(options));
    assert.match(server.errors(), /password/i);
    await server.stop();
  }
});

test('nothing can be changed without signing in', () =>
  withServer({}, async ({ call }) => {
    const content = await call('GET', '/api/content');
    assert.equal(content.json.menu.length, 28);
    assert.equal((await call('PUT', '/api/content', content.json)).status, 401);
    assert.equal((await call('POST', '/api/images', PNG)).status, 401);
  }));

test('wrong content is refused, and changes nothing', () =>
  withServer({}, async ({ call, signIn }) => {
    await signIn();
    const first = (await call('GET', '/api/content')).json;
    const mistakes = {
      'price of 0': (c) => (c.menu[0].price = 0),
      'price as text': (c) => (c.menu[0].price = '4'),
      'no name': (c) => (c.menu[0].name = ' '),
      'unknown section': (c) => (c.menu[0].section = 'bar'),
      'two with one id': (c) => (c.menu[1].id = c.menu[0].id),
      'id that breaks out': (c) => (c.menu[0].id = '"><img'),
      'reserved id': (c) => (c.menu[0].id = 'constructor'),
      'picture from elsewhere': (c) => (c.menu[0].image = 'https://evil.example/a.png'),
      'path in a picture': (c) => (c.menu[0].image = 'uploads/../content.json'),
      'no cats': (c) => (c.cats = []),
      'free delivery below zero': (c) => (c.shop.freeFrom = -1),
      'two sizes with one name': (c) => (c.goods[0].choice.items[1][0] = c.goods[0].choice.items[0][0]),
    };
    for (const [name, change] of Object.entries(mistakes)) {
      const content = structuredClone(first);
      change(content);
      const answer = await call('PUT', '/api/content', content);
      assert.equal(answer.status, 400, name);
      assert.ok(answer.json.error.length > 8, name);
    }
    assert.equal((await call('PUT', '/api/content', bytes('{oops'))).status, 400);
    assert.equal((await call('PUT', '/api/content', bytes('null'))).status, 400);
    assert.deepEqual((await call('GET', '/api/content')).json, first);
  }));

test('saving, and what is still there after a restart', async () => {
  const dataFolder = tempFolder();
  let saved;
  await withServer({ dataFolder }, async ({ call, signIn }) => {
    await signIn();
    const first = (await call('GET', '/api/content')).json;
    const content = structuredClone(first);
    content.menu[0].price = 4.8;
    content.menu[0].name = 'Latte </script><b>';
    content.extra = 'drop me';
    saved = await call('PUT', '/api/content', content);
    assert.equal(saved.status, 200);
    assert.equal(saved.json.rev, 2);
    assert.ok(!('extra' in saved.json), 'unknown parts are dropped');
    assert.equal((await call('PUT', '/api/content', first)).status, 409, 'an old copy cannot overwrite it');

    const page = (await call('GET', '/')).text;
    assert.ok(!page.includes('Latte </script>'), 'text cannot break the page');
    assert.ok(page.includes('Latte \\u003c/script>'));
  });
  await withServer({ dataFolder }, async ({ call }) => {
    assert.deepEqual((await call('GET', '/api/content')).json, saved.json);
    const previous = fs.readFileSync(path.join(dataFolder, 'content.json.previous'), 'utf8');
    assert.equal(JSON.parse(previous).rev, 1);
  });
  fs.rmSync(dataFolder, { recursive: true });
});

test('pictures', () =>
  withServer({}, async ({ call, signIn }) => {
    await signIn();
    const saved = await call('POST', '/api/images', PNG);
    assert.equal(saved.status, 201);
    const picture = await call('GET', `/${saved.json.image}`);
    assert.equal(picture.headers.get('content-type'), 'image/png');
    assert.equal((await call('POST', '/api/images', bytes('<html><script>1</script></html>'))).status, 400);
    const tooBig = Buffer.concat([PNG, Buffer.alloc(4_200_000)]);
    assert.equal((await call('POST', '/api/images', tooBig)).status, 413);
  }));

test('only the finished pages can be downloaded', () =>
  withServer({}, async ({ call }, { url }) => {
    const { port } = new URL(url);
    // fetch() tidies such addresses, so this uses http.get
    const statusOf = (address) =>
      new Promise((resolve) => {
        http.get({ port, path: address }, (response) => {
          response.resume();
          resolve(response.statusCode);
        });
      });
    const hidden = [
      '/server/data/content.json',
      '/server/index.js',
      '/src/test-accounts.json',
      '/%2e%2e/etc/passwd',
      '/assets/../../package.json',
      '/uploads/..%2fcontent.json',
      '/.git/config',
      '/constructor',
      '//',
    ];
    for (const address of hidden) assert.equal(await statusOf(address), 404, address);
    for (const address of ['/', '/admin', '/shop.js', '/admin-styles.css', '/assets/images/cafe.webp']) {
      assert.equal(await statusOf(address), 200, address);
    }
    assert.equal((await call('DELETE', '/')).status, 405);
    assert.equal((await call('HEAD', '/api/content')).status, 200);

    const etag = (await call('GET', '/shop.js')).headers.get('etag');
    const again = await call('GET', '/shop.js', undefined, { 'If-None-Match': etag });
    assert.equal(again.status, 304, 'an unchanged file is not sent twice');
  }));

test('a damaged or missing file falls back to the last good one', async () => {
  const dataFolder = tempFolder();
  const file = path.join(dataFolder, 'content.json');
  await withServer({ dataFolder }, async ({ signIn, edit }) => {
    await signIn();
    await edit((content) => (content.shop.town = 'One'));
    await edit((content) => (content.shop.town = 'Two'));
  });

  fs.writeFileSync(file, '{"v":1,');
  await withServer({ dataFolder }, async ({ call }) => {
    const { shop, rev } = (await call('GET', '/api/content')).json;
    assert.equal(shop.town, 'One');
    assert.ok(rev > 1000, 'a page opened before the damage cannot overwrite it');
    assert.ok(
      fs.readdirSync(dataFolder).some((name) => name.includes('damaged')),
      'the damaged file is kept',
    );
  });

  fs.rmSync(file);
  await withServer({ dataFolder }, async ({ call }) => {
    assert.equal((await call('GET', '/api/content')).json.shop.town, 'One');
  });

  const { rev, ...withoutRev } = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(withoutRev));
  await withServer({ dataFolder }, async ({ signIn, edit }) => {
    await signIn();
    await edit(() => {});
    await edit(() => {});
  });

  fs.writeFileSync(file, 'x');
  fs.writeFileSync(`${file}.previous`, 'x');
  const server = await startServer({ dataFolder });
  assert.equal(server.exitCode, 1);
  assert.match(server.errors(), /Look in/);
  fs.rmSync(dataFolder, { recursive: true });
});
