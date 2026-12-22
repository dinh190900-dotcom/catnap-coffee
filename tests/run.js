// Runs every test file, three at a time.
// More at once would slow the browsers down until steps run out of time.
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const files = fs
  .readdirSync(__dirname)
  .filter((name) => name.endsWith('.test.js'))
  .map((name) => path.join(__dirname, name));

const { status } = spawnSync(process.execPath, ['--test', '--test-concurrency=3', ...files], {
  stdio: 'inherit',
});
process.exit(status ?? 1);
