// Starts the server. It uses only what Node.js brings along: there is nothing to install.
//   npm run demo                                    on this computer, with the test account
//   ADMIN_EMAIL=… ADMIN_PASSWORD=… npm start        with your own account
const http = require('http');
const { createApi } = require('./api');
const { createAuth } = require('./auth');
const { isLocalAddress, readConfig } = require('./config');
const { openContentStore } = require('./content-store');
const { HttpError, sendJson } = require('./http');
const { createPages } = require('./pages');
const { openUploads } = require('./uploads');

const ONE_YEAR = 31536000;

/** The demo has a public password. A tunnel or proxy to this computer must not open it to others. */
function refuseOutsiders({ headers }) {
  if (isLocalAddress(headers.host) && !headers['x-forwarded-for'] && !headers.forwarded) return;
  throw new HttpError(403, 'This demo only opens on the computer that runs it.');
}

function createServer(config) {
  const store = openContentStore(config);
  const uploads = openUploads(config.dataFolder);
  // After a repair, the pictures of the damaged version stay for a day, so it can be mended by hand.
  if (store.repaired) uploads.keepAllForNow();
  else uploads.tidy({ before: store.current(), versions: store.versions() });
  const auth = createAuth(config);
  const handleApi = createApi({ auth, store, uploads });
  const handlePage = createPages({ ...config, store, uploads });

  return http.createServer(async (request, response) => {
    try {
      if (config.https) response.setHeader('Strict-Transport-Security', `max-age=${ONE_YEAR}`);
      if (config.demo) refuseOutsiders(request);
      const pathname = request.url.split(/[?#]/)[0];
      const handle = pathname.startsWith('/api/') ? handleApi : handlePage;
      await handle(request, response, pathname);
    } catch (error) {
      if (response.headersSent) {
        response.end();
      } else if (error instanceof HttpError) {
        sendJson(response, error.status, { error: error.message });
      } else {
        console.error(error);
        sendJson(response, 500, { error: 'Something went wrong on the server. Nothing was changed.' });
      }
    }
  });
}

function start() {
  const config = readConfig();
  const server = createServer(config);
  server.listen(config.port, config.host, () => {
    const url = `http://localhost:${server.address().port}`;
    console.log(`Shop:  ${url}/\nAdmin: ${url}/admin`);
    if (config.demo) console.log(`Sign in with ${config.admin.email} and ${config.admin.password}`);
  });
}

try {
  start();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
