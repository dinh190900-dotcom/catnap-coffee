// Turns src/ into the finished pages in dist/.
//   npm run build     once
//   npm run watch     again after every change
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const { renderPage } = require('./pages');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');

/** Each page becomes three files: its HTML, one stylesheet and one script. */
const PAGES = [
  { folder: 'shop', html: 'index.html' },
  { folder: 'admin', html: 'admin.html' },
  { folder: 'app', html: 'app.html' },
];

async function buildPage({ folder, html }) {
  const source = path.join(SRC, folder);
  fs.writeFileSync(path.join(DIST, html), renderPage(source));
  await esbuild.build({
    entryPoints: {
      [folder]: path.join(source, 'scripts/main.js'),
      [`${folder}-styles`]: path.join(source, 'styles/main.css'),
    },
    entryNames: '[name]',
    outdir: DIST,
    bundle: true,
    target: 'es2022',
    charset: 'utf8',
    external: ['*.woff2'],
    logLevel: 'warning',
  });
}

async function build() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });
  fs.cpSync(path.join(SRC, 'assets'), path.join(DIST, 'assets'), { recursive: true });
  for (const name of ['app.webmanifest', 'app-worker.js']) {
    fs.copyFileSync(path.join(SRC, 'app', name), path.join(DIST, name));
  }
  await Promise.all(PAGES.map(buildPage));
}

function watch() {
  let waiting;
  console.log('Watching src/. Press Ctrl+C to stop.');
  fs.watch(SRC, { recursive: true }, () => {
    clearTimeout(waiting);
    waiting = setTimeout(async () => {
      try {
        await build();
        console.log(`Built at ${new Date().toLocaleTimeString()}`);
      } catch (error) {
        console.error(error.message);
      }
    }, 100);
  });
}

build().then(
  () => {
    console.log('Built dist/');
    if (process.argv.includes('--watch')) watch();
  },
  (error) => {
    console.error(error.message);
    process.exit(1);
  },
);
