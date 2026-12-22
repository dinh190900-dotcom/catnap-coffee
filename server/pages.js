// The two pages, and the files they use.
const fs = require('fs');
const path = require('path');
const { HttpError, send, sendFile, CONTENT_TYPES } = require('./http');

const CONTENT_TAG = /<script id="content" type="application\/json">.*?<\/script>/s;
const BUILT_FILE = /^\/(?:[\w-]+\.(?:css|js)|assets(?:\/[\w-]+)+\.\w+)$/;
const UPLOAD = /^\/uploads\/([a-f0-9]{32}\.(?:webp|png|jpg))$/;

const CHECK_EACH_TIME = 'no-cache';
const ONE_DAY = 'public, max-age=86400';
const FOREVER = 'public, max-age=31536000, immutable';

const PAGES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/admin': 'admin.html',
  '/admin.html': 'admin.html',
};

function createPages({ pagesFolder, demo, store, uploads }) {
  /** Puts the saved content into the page, so visitors see it without waiting. */
  function sendPage(response, name) {
    const html = fs.readFileSync(path.join(pagesFolder, name), 'utf8');
    const json = JSON.stringify(store.current()).replaceAll('<', '\\u003c');
    const tag = `<script id="content" type="application/json" data-source="server" data-test-accounts="${demo}">${json}</script>`;
    send(
      response,
      200,
      html.replace(CONTENT_TAG, () => tag),
      { 'Content-Type': CONTENT_TYPES['.html'], 'Cache-Control': 'no-store' },
    );
  }

  return async function handlePage(request, response, pathname) {
    if (request.method !== 'GET' && request.method !== 'HEAD') throw new HttpError(405, 'Not allowed.');
    if (Object.hasOwn(PAGES, pathname)) return sendPage(response, PAGES[pathname]);

    const upload = UPLOAD.exec(pathname);
    if (upload) return sendFile(request, response, uploads.pathOf(upload[1]), FOREVER);

    if (!BUILT_FILE.test(pathname)) throw new HttpError(404, 'Not found.');
    const cache = pathname.startsWith('/assets/') ? ONE_DAY : CHECK_EACH_TIME;
    return sendFile(request, response, path.join(pagesFolder, pathname), cache);
  };
}

module.exports = { createPages };
