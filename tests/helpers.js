// What several test files need: a server with its own empty data folder, and a browser.
const { after, before } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
const ACCOUNTS = require('../src/test-accounts.json');

const SIZES = {
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};

const PICTURE = path.join(ROOT, 'src/assets/images/room.webp');
const fileUrl = (page) => pathToFileURL(path.join(ROOT, 'dist', page)).href;
const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const tempFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'catnap-'));

// ---------- server ----------

/**
 * Starts the server on a free port. Without a data folder, it gets a new one that is removed after.
 * If the server refuses to start, `exitCode` and `errors()` say why.
 */
function startServer({ dataFolder, env = {}, args = [] } = {}) {
  const folder = dataFolder || tempFolder();
  const child = spawn(process.execPath, [path.join(ROOT, 'server/index.js'), ...args], {
    env: {
      ...process.env,
      DATA_DIR: folder,
      PORT: '0',
      ADMIN_EMAIL: ACCOUNTS.admin.email,
      ADMIN_PASSWORD: ACCOUNTS.admin.password,
      ...env,
    },
  });
  let errors = '';
  let output = '';
  child.stderr.on('data', (chunk) => (errors += chunk));

  return new Promise((resolve) => {
    const stop = async () => {
      if (child.exitCode === null) {
        const closed = new Promise((done) => child.on('close', done));
        child.kill();
        await closed;
      }
      if (!dataFolder) fs.rmSync(folder, { recursive: true, force: true });
    };
    child.on('close', (exitCode) => resolve({ exitCode, errors: () => errors, stop }));
    child.stdout.on('data', (chunk) => {
      output += chunk;
      const url = /Shop: +(http:\/\/localhost:\d+)/.exec(output)?.[1];
      if (url) resolve({ url, errors: () => errors, stop });
    });
  });
}

/** Calls the API as a browser on our own pages would. */
function createClient(url) {
  let cookie = '';

  async function call(method, pathname, body, headers = {}) {
    const isRaw = body === undefined || body instanceof Uint8Array;
    const response = await fetch(url + pathname, {
      method,
      body: isRaw ? body : JSON.stringify(body),
      headers: { Origin: url, Cookie: cookie, ...headers },
    });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Not every answer is JSON.
    }
    return { status: response.status, headers: response.headers, text, json };
  }

  return {
    call,
    async signIn(account = ACCOUNTS.admin) {
      const answer = await call('POST', '/api/login', account);
      if (answer.status === 200) cookie = answer.headers.get('set-cookie').split(';')[0];
      return answer;
    },
    /** Changes the saved content, such as edit((content) => { content.shop.fee = 3; }) */
    async edit(change) {
      const content = (await call('GET', '/api/content')).json;
      change(content);
      const answer = await call('PUT', '/api/content', content);
      assert.equal(answer.status, 200, answer.text);
      return answer.json;
    },
  };
}

// ---------- browser ----------

/** One browser for a test file. Returns a function that opens pages in it. */
function useBrowser() {
  const { chromium } = require('playwright');
  let browser;
  before(async () => (browser = await chromium.launch()));
  after(() => browser.close());

  /** Pages with the same `context` share storage and cookies, like two tabs. */
  return async function openPage({ size = SIZES.desktop, url, date, context } = {}) {
    const owner = context || (await browser.newContext({ viewport: size }));
    const page = await owner.newPage();
    page.setDefaultTimeout(6000);
    page.problems = [];
    page.on('pageerror', (error) => page.problems.push(error.message));
    if (date) await page.clock.setFixedTime(new Date(`${date}T12:00:00`));
    if (url) await page.goto(url);
    return page;
  };
}

const noProblems = (page) => assert.deepEqual(page.problems, [], 'errors in the page');

const fitsWidth = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

// ---------- steps in the shop ----------

function shopSteps(page) {
  const text = (selector) => page.textContent(selector);
  const submit = (form) => page.click(`${form} [type=submit]`);
  const openAccount = () => page.click('.view:not([hidden]) .account-button');

  async function menuLink(name) {
    await page.click(`.view:not([hidden]) nav a:text("${name}")`);
    await page.waitForSelector(`.view:not([hidden]) nav a[aria-current]:text("${name}")`);
  }

  /** Waits until the step that a closed window left in the history is gone. */
  const windowsClosed = () => page.waitForFunction(() => !window.history.state?.window);

  async function choose(product, { options = [], quantity = 1 } = {}) {
    await page.click(`[data-product=${product}]`);
    for (const option of options) await page.click(`.option label:has-text("${option}")`);
    for (let i = 1; i < quantity; i += 1) await page.click('#detail .stepper button:last-child');
  }

  async function buy(product, choices) {
    await choose(product, choices);
    await page.click('#detail .buy-row .button');
  }

  async function signIn(email = ACCOUNTS.member.email) {
    await openAccount();
    await page.fill('#sign-in-email', email);
    await submit('#sign-in-form');
    await page.waitForSelector('#account', { state: 'hidden' });
  }

  async function useVoucher(code) {
    await page.fill('#voucher-code', code);
    await submit('#voucher-form');
  }

  return { buy, choose, menuLink, openAccount, signIn, submit, text, useVoucher, windowsClosed };
}

// ---------- steps in the admin page ----------

function adminSteps(page) {
  const row = (name) => page.locator('#list li', { hasText: name }).first();
  const editorClosed = () => page.waitForSelector('#editor', { state: 'hidden' });

  async function signIn(account = ACCOUNTS.admin) {
    await page.fill('#login-email', account.email);
    await page.fill('#login-password', account.password);
    await page.keyboard.press('Enter');
    await page.waitForSelector('#list li');
  }

  async function save() {
    await page.click('#editor-save');
    await editorClosed();
  }

  return {
    editorClosed,
    row,
    save,
    signIn,
    edit: (name) => row(name).getByRole('button', { name: /^Edit/ }).click(),
    error: () => page.textContent('#editor-error'),
    field: (label) => page.getByLabel(label, { exact: true }),
    rows: () => page.locator('#list li').count(),
    tab: (name) => page.click(`#tabs button:text("${name}")`),
  };
}

module.exports = {
  ACCOUNTS,
  PICTURE,
  ROOT,
  SIZES,
  adminSteps,
  createClient,
  fileUrl,
  fitsWidth,
  noProblems,
  shopSteps,
  startServer,
  tempFolder,
  useBrowser,
  wait,
};
