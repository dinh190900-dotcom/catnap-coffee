// Sign-in for one owner: an email, a password, and a cookie that scripts cannot read.
const crypto = require('crypto');
const { HttpError } = require('./http');

const SESSION_HOURS = 8;
const MAX_TRIES = 5;
const TRY_AGAIN_AFTER = 60 * 1000;

const hash = (text) => crypto.createHash('sha256').update(String(text)).digest();

/** Compares in constant time, so the time it takes says nothing about how close a guess was. */
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));

const tidyEmail = (email) => String(email).trim().toLowerCase();

const lastValue = (header) =>
  String(header || '')
    .split(',')
    .pop()
    .trim();

function createAuth({ admin, trustProxy, https }) {
  const sessions = new Map(); // token -> when it ends
  const tries = new Map(); // address -> { count, until }

  const forgetOld = () => {
    const now = Date.now();
    for (const [token, end] of sessions) if (end < now) sessions.delete(token);
    for (const [address, { until }] of tries) if (until < now) tries.delete(address);
  };

  const tokenOf = (request) => /(?:^|; )catnap=([a-f0-9]{64})/.exec(request.headers.cookie || '')?.[1];

  const cookie = (token, seconds) =>
    `catnap=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${https ? '; Secure' : ''}`;

  // Behind a proxy, every visitor seems to come from the proxy, so read what it adds.
  const addressOf = (request) =>
    (trustProxy && lastValue(request.headers['x-forwarded-for'])) || request.socket.remoteAddress;
  const hostOf = (request) =>
    (trustProxy && lastValue(request.headers['x-forwarded-host']).replace(/:(443|80)$/, '')) ||
    request.headers.host;

  function countTry(request) {
    const address = addressOf(request);
    const count = tries.get(address)?.count || 0;
    if (count >= MAX_TRIES) throw new HttpError(429, 'Too many tries. Wait a minute, then try again.');
    tries.set(address, { count: count + 1, until: Date.now() + TRY_AGAIN_AFTER });
  }

  return {
    isSignedIn(request) {
      const end = sessions.get(tokenOf(request));
      return end !== undefined && end > Date.now();
    },

    /** Changes may only be asked for by our own pages. */
    requireSameSite(request) {
      let origin = '';
      try {
        origin = new URL(request.headers.origin).host;
      } catch {
        // No origin, or a broken one: refused below.
      }
      if (origin !== hostOf(request)) throw new HttpError(403, 'This request came from another site.');
    },

    /** Call before reading the password, so that slow requests count too. */
    startSignIn(request) {
      forgetOld();
      countTry(request);
    },

    /** Returns the cookie to send. The message never says which of the two was wrong. */
    signIn(request, { email, password } = {}) {
      const given = typeof email === 'string' && typeof password === 'string';
      const rightEmail = same(tidyEmail(given ? email : ''), tidyEmail(admin.email));
      const rightPassword = same(given ? password : '', admin.password);
      if (!given || !rightEmail || !rightPassword) {
        throw new HttpError(401, 'That email or password is not right.');
      }
      tries.delete(addressOf(request));
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, Date.now() + SESSION_HOURS * 60 * 60 * 1000);
      return cookie(token, SESSION_HOURS * 60 * 60);
    },

    signOut(request) {
      sessions.delete(tokenOf(request));
      return cookie('', 0);
    },
  };
}

module.exports = { createAuth };
