// Every setting, read once from the environment. The README lists them all.
const crypto = require('crypto');
const path = require('path');
const testAccounts = require('../src/test-accounts.json');

const ROOT = path.join(__dirname, '..');
const MIN_PASSWORD_LENGTH = 10;
const LOCAL_HOSTS = ['127.0.0.1', '::1', 'localhost'];

/** True when a visitor typed the address of this computer, such as localhost:3000 or [::1]:3000. */
const isLocalAddress = (host) =>
  LOCAL_HOSTS.includes(
    String(host || '')
      .replace(/:\d+$/, '')
      .replace(/^\[|\]$/g, ''),
  );

/**
 * The owner's email and password.
 * The test account is in a public repository, so it may only open a server on this computer.
 */
function readAdmin({ env, demo, host, trustProxy }) {
  const reachable = !LOCAL_HOSTS.includes(host) || trustProxy;
  if (demo) {
    if (reachable) throw new Error('--demo uses a public password, so it only runs on this computer.');
    return testAccounts.admin;
  }

  const email = env.ADMIN_EMAIL || testAccounts.admin.email;
  const password = env.ADMIN_PASSWORD;
  if (!password) {
    const generated = crypto.randomBytes(9).toString('base64url');
    console.log(`No ADMIN_PASSWORD was set. For this run, sign in as ${email} with: ${generated}`);
    return { email, password: generated };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD needs at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (reachable && password === testAccounts.admin.password) {
    throw new Error('ADMIN_PASSWORD is the public test password. Choose another one.');
  }
  return { email, password };
}

function readConfig(env = process.env, args = process.argv) {
  const demo = args.includes('--demo');
  const host = env.HOST || '127.0.0.1';
  const trustProxy = env.TRUST_PROXY === '1';
  return {
    demo,
    host,
    trustProxy,
    port: Number(env.PORT || 3000),
    https: env.HTTPS === '1',
    admin: readAdmin({ env, demo, host, trustProxy }),
    pagesFolder: path.join(ROOT, 'dist'),
    dataFolder: env.DATA_DIR || path.join(__dirname, 'data'),
    firstContentFile: path.join(ROOT, 'src/content.json'),
  };
}

module.exports = { readConfig, isLocalAddress };
