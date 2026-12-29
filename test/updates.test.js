// Version comparison and the update check. Run with: node test/updates.test.js

const assert = require('assert');
const { check, isNewer, tagFromLocation } = require('../src/updates');

let passed = 0;
async function ok(name, fn) {
  await fn();
  passed++;
  console.log('PASS ' + name);
}

(async () => {
  await ok('newer versions compare as numbers', () => {
    assert(isNewer('v0.3.7', '0.3.6'));
    assert(isNewer('v0.3.10', '0.3.9'));
    assert(isNewer('v1.0', '0.9.9'));
  });

  await ok('same, older and unreadable versions stay quiet', () => {
    assert(!isNewer('v0.3.6', '0.3.6'));
    assert(!isNewer('v0.3.5', '0.3.6'));
    assert(!isNewer('v1.1.3-portable', '1.1.3'));
    assert(!isNewer('nightly', '0.3.6'));
    assert(!isNewer(null, '0.3.6'));
  });

  await ok('tag comes from the release redirect', () => {
    assert.strictEqual(tagFromLocation('https://github.com/ohcee/veil-quickminer/releases/tag/v0.3.7'), 'v0.3.7');
    assert.strictEqual(tagFromLocation('https://github.com/ohcee/veil-quickminer/releases'), null);
    assert.strictEqual(tagFromLocation(undefined), null);
  });

  await ok('check links to the newer release', async () => {
    assert.deepStrictEqual(await check('ohcee/veil-quickminer', '0.3.6', async () => 'v0.4.0'), {
      version: '0.4.0',
      url: 'https://github.com/ohcee/veil-quickminer/releases/tag/v0.4.0',
    });
    assert.strictEqual(await check('ohcee/veil-quickminer', '0.4.0', async () => 'v0.4.0'), null);
    assert.strictEqual(await check('ohcee/veil-quickminer', '0.4.0', async () => null), null);
  });

  console.log(passed + ' passed');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
