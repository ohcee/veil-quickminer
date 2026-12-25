// A pool ban pauses the run and picks it up again. Run with: node test/ban.test.js
// Uses a stand in miner script, so no network and no real hashing.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const minerman = require('../src/minerman');

const def = minerman.manifest.miners.randomx;
const asset = def.assets[process.platform + '-' + os.arch()];
if (process.platform === 'win32' || !asset) {
  console.log('SKIP ban pause (needs a posix shell and a miner build for this machine)');
  process.exit(0);
}

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'qm-ban-'));
const dir = path.join(base, 'miners', 'randomx', def.tag);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, '.verified-' + asset), 'test\n');
fs.writeFileSync(
  path.join(dir, 'xmrig'),
  `#!/bin/sh
echo run >> "${base}/runs"
if [ "$(wc -l < "${base}/runs")" -eq 1 ]; then
  echo ' cpu      accepted (3/0) diff 25000 (90 ms)'
  echo ' cpu      rejected (3/1) diff 25000 "Your IP is banned" (90 ms)'
else
  echo ' cpu      accepted (2/0) diff 25000 (90 ms)'
fi
exec sleep 30
`,
  { mode: 0o755 }
);

const events = [];
const cfg = { mode: 'pool', algo: 'randomx', address: 'bv1qtest', host: 'pool.test', port: 1, vendor: null };
const until = async (what, test) => {
  for (let i = 0; i < 100; i++) {
    if (test()) return;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('timed out waiting for ' + what + '\n' + JSON.stringify(events.filter((e) => e.type !== 'log')));
};
const last = (type) => events.filter((e) => e.type === type).pop();
const runs = () => fs.readFileSync(path.join(base, 'runs'), 'utf8').trim().split('\n').length;

(async () => {
  await minerman.start(cfg, { baseDir: base, banWaitMs: 700, onEvent: (e) => events.push(e) });
  await until('the pause', () => last('paused'));
  assert(/pool\.test has banned this IP/.test(last('paused').text));
  assert.strictEqual(minerman.isMining(), true, 'a paused run still counts as running');
  await assert.rejects(minerman.start(cfg, { baseDir: base }), /already mining/);
  console.log('PASS a ban pauses the miner and says why');

  await until('the second run', () => last('share') && last('share').accepted === 5);
  assert.strictEqual(last('share').rejected, 1);
  assert(!last('error'), 'the pause is not reported as a crash');
  console.log('PASS mining resumes by itself and the totals carry on');

  await minerman.stop();
  assert.strictEqual(minerman.isMining(), false);
  const log = fs.readFileSync(path.join(base, 'logs', 'miner.log'), 'utf8');
  assert(/Your IP is banned/.test(log) && /pausing until/.test(log) && !/bv1qtest/.test(log));
  console.log('PASS the log file keeps the reject reason and not the address');

  // stop during the wait must cancel the retry
  fs.rmSync(path.join(base, 'runs'));
  events.length = 0;
  await minerman.start(cfg, { baseDir: base, banWaitMs: 700, onEvent: (e) => events.push(e) });
  await until('the pause', () => last('paused'));
  await minerman.stop();
  await new Promise((r) => setTimeout(r, 1100));
  assert.strictEqual(runs(), 1);
  assert.strictEqual(minerman.isMining(), false);
  assert(fs.existsSync(path.join(base, 'logs', 'miner.prev.log')));
  console.log('PASS stop during the wait stays stopped');

  fs.rmSync(base, { recursive: true, force: true });
  console.log('4 checks passed');
  process.exit(0);
})().catch(async (err) => {
  console.error('FAIL ' + err.message);
  await minerman.stop();
  process.exit(1);
});
