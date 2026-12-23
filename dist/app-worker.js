// Keeps the last copy of the app, so that it opens without a connection.
// It leaves the website and the admin page alone.
const CACHE = 'catnap-app';
const FILES = [
  'app.html',
  'app.js',
  'app-styles.css',
  'app.webmanifest',
  'assets/fonts/bellefair.woff2',
  'assets/fonts/bvp-400.woff2',
  'assets/fonts/bvp-500.woff2',
  'assets/fonts/bvp-600.woff2',
];
const addressOf = (file) => new URL(file, self.location).href;
const isOurs = (url) => FILES.map(addressOf).includes(url) || url === addressOf('app');

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map(addressOf))));
});

self.addEventListener('fetch', (event) => {
  const url = event.request.url.split(/[?#]/)[0];
  if (event.request.method !== 'GET' || !isOurs(url)) return;
  const page = url === addressOf('app') ? addressOf('app.html') : url;
  event.respondWith(newestCopy(event.request, page));
});

/** From the server when it answers, and otherwise the copy. */
async function newestCopy(request, page) {
  try {
    const response = await fetch(request);
    if (response.ok) (await caches.open(CACHE)).put(page, response.clone());
    return response;
  } catch {
    return (await caches.match(page)) || Response.error();
  }
}
