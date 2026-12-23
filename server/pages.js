// The three pages, and the files they use.
const fs = require('fs');
const path = require('path');
const { HttpError, sendText, sendFile, CONTENT_TYPES } = require('./http');

const CONTENT_TAG = /<script id="content" type="application\/json">.*?<\/script>/s;
const BUILT_FILE = /^\/(?:[\w-]+\.(?:css|js|webmanifest)|assets(?:\/[\w-]+)+\.\w+)$/;
const UPLOAD = /^\/uploads\/([a-f0-9]{32}\.(?:webp|png|jpg))$/;

const CHECK_EACH_TIME = 'no-cache';
const ONE_DAY = 'public, max-age=86400';
const FOREVER = 'public, max-age=31536000, immutable';

const PAGES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/admin': 'admin.html',
  '/admin.html': 'admin.html',
  '/app': 'app.html',
  '/app.html': 'app.html',
};

function createPages({ pagesFolder, demo, store, uploads }) {
  /** Puts the saved content into the page, so visitors see it without waiting. */
  async function sendPage(request, response, name) {
    const file = path.join(pagesFolder, name);
    const html = await fs.promises.readFile(file, 'utf8');
    const { mtimeMs } = await fs.promises.stat(file);
    const content = store.current();
    const json = JSON.stringify(content).replaceAll('<', '\\u003c');
    const tag = `<script id="content" type="application/json" data-source="server" data-test-accounts="${demo}">${json}</script>`;
    const page = {
      name: file,
      version: `${mtimeMs}-${content.rev}`,
      body: html.replace(CONTENT_TAG, () => tag),
    };
    await sendText(request, response, page, {
      'Content-Type': CONTENT_TYPES['.html'],
      'Cache-Control': 'no-store',
    });
  }

  return async function handlePage(request, response, pathname) {
    if (request.method !== 'GET' && request.method !== 'HEAD') throw new HttpError(405, 'Not allowed.');
    if (Object.hasOwn(PAGES, pathname)) return sendPage(request, response, PAGES[pathname]);

    const upload = UPLOAD.exec(pathname);
    if (upload) return sendFile(request, response, uploads.pathOf(upload[1]), FOREVER);

    if (!BUILT_FILE.test(pathname)) throw new HttpError(404, 'Not found.');
    const cache = pathname.startsWith('/assets/') ? ONE_DAY : CHECK_EACH_TIME;
    return sendFile(request, response, path.join(pagesFolder, pathname), cache);
  };
}

module.exports = { createPages };
