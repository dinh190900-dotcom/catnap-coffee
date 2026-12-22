// Everything under /api/. The table at the end lists all of it.
const { HttpError, readBody, sendJson } = require('./http');
const { checkContent } = require('./validate');

const MAX_SIGN_IN = 2_000;
const MAX_CONTENT = 4_000_000; // every text at its longest, in letters of three bytes such as ế
const MAX_PICTURE = 4_000_000;

function createApi({ auth, store, uploads }) {
  const showContent = (request, response) => sendJson(response, 200, store.current());

  const showMe = (request, response) => sendJson(response, 200, { signedIn: auth.isSignedIn(request) });

  async function signIn(request, response) {
    auth.startSignIn(request);
    let details;
    try {
      details = JSON.parse(await readBody(request, MAX_SIGN_IN)) || {};
    } catch {
      details = {};
    }
    sendJson(response, 200, { ok: true }, { 'Set-Cookie': auth.signIn(request, details) });
  }

  const signOut = (request, response) =>
    sendJson(response, 200, { ok: true }, { 'Set-Cookie': auth.signOut(request) });

  async function saveContent(request, response) {
    const body = await readBody(request, MAX_CONTENT);
    let sent;
    try {
      sent = JSON.parse(body);
    } catch {
      throw new HttpError(400, 'The content could not be read.');
    }
    const before = store.current();
    const saved = store.save(checkContent(sent), sent.rev);
    if (!saved) throw new HttpError(409, 'Someone saved another change first. Reload the page to see it.');
    uploads.tidy({ before, versions: store.versions() });
    sendJson(response, 200, saved);
  }

  async function savePicture(request, response) {
    const image = uploads.save(await readBody(request, MAX_PICTURE));
    sendJson(response, 201, { image });
  }

  const PUBLIC = { sameSite: false, signedIn: false };
  const OWN_PAGES = { sameSite: true, signedIn: false };
  const OWNER = { sameSite: true, signedIn: true };

  const routes = {
    'GET /api/content': [PUBLIC, showContent],
    'GET /api/me': [PUBLIC, showMe],
    'POST /api/login': [OWN_PAGES, signIn],
    'POST /api/logout': [OWN_PAGES, signOut],
    'PUT /api/content': [OWNER, saveContent],
    'POST /api/images': [OWNER, savePicture],
  };

  return async function handleApi(request, response, pathname) {
    const method = request.method === 'HEAD' ? 'GET' : request.method;
    const route = routes[`${method} ${pathname}`];
    if (!route) throw new HttpError(404, 'Not found.');
    const [rule, handler] = route;
    if (rule.sameSite) auth.requireSameSite(request);
    if (rule.signedIn && !auth.isSignedIn(request)) throw new HttpError(401, 'Please sign in again.');
    await handler(request, response);
  };
}

module.exports = { createApi };
