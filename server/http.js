// Small helpers for reading requests and sending answers.
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const zlib = require('zlib');

const gzip = promisify(zlib.gzip);

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join('; '),
};

/** An error whose message may be shown to the person using the site. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(response, status, body, headers = {}) {
  response.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  response.end(body);
}

function sendJson(response, status, data, headers = {}) {
  send(response, status, JSON.stringify(data), {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers,
  });
}

const compressed = new Map(); // name -> { version, bytes }: the last version of each text

/** Sends a text, compressed when the browser can read that. `version` changes when the text does. */
async function sendText(request, response, { name, version, body }, headers) {
  const all = { ...headers, Vary: 'Accept-Encoding' };
  if (!/\bgzip\b/.test(request.headers['accept-encoding'] || '')) {
    send(response, 200, body, all);
    return;
  }
  if (compressed.get(name)?.version !== version) {
    compressed.set(name, { version, bytes: await gzip(body) });
  }
  send(response, 200, compressed.get(name).bytes, { ...all, 'Content-Encoding': 'gzip' });
}

/** True when the browser has this version. Proxies may put W/ in front of a tag, so leave that out. */
const alreadyHas = (request, etag) =>
  String(request.headers['if-none-match'] || '')
    .split(',')
    .some((tag) => tag.trim().replace(/^W\//, '') === etag.replace(/^W\//, ''));

/** Sends a file, or only "not changed" when the browser already has this version. */
async function sendFile(request, response, file, cacheControl) {
  let details;
  try {
    details = await fs.promises.stat(file);
  } catch {
    throw new HttpError(404, 'Not found.');
  }
  if (!details.isFile()) throw new HttpError(404, 'Not found.');

  const etag = `W/"${details.size}-${Math.floor(details.mtimeMs)}"`;
  const headers = { 'Cache-Control': cacheControl, ETag: etag };
  if (alreadyHas(request, etag)) {
    send(response, 304, undefined, headers);
    return;
  }
  const type = CONTENT_TYPES[path.extname(file)] || 'application/octet-stream';
  const body = await fs.promises.readFile(file);
  if (type.startsWith('text/')) {
    const text = { name: file, version: etag, body };
    await sendText(request, response, text, { ...headers, 'Content-Type': type });
  } else {
    send(response, 200, body, { ...headers, 'Content-Type': type });
  }
}

/** Reads the whole body. Reads to the end even when it is too big, so the answer can be sent. */
function readBody(request, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) chunks.length = 0;
      else chunks.push(chunk);
    });
    request.on('end', () => {
      if (size > maxBytes) reject(new HttpError(413, 'That is too big.'));
      else resolve(Buffer.concat(chunks));
    });
    request.on('error', reject);
  });
}

module.exports = { HttpError, sendJson, sendText, sendFile, readBody, CONTENT_TYPES };
