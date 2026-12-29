// Tells the user when a newer release is out. It only looks and links, nothing
// is downloaded or installed. Any failure is silent, a miner without GitHub
// access should not be bothered. Plain Node so it tests standalone.

const https = require('https');

// "v1.1.3-portable" -> [1, 1, 3]
function parseVersion(s) {
  const m = String(s || '').match(/^v?(\d+)\.(\d+)(?:\.(\d+))?/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3] || 0)] : null;
}

// suffixes are ignored: v1.1.3-portable is not newer than 1.1.3
function isNewer(candidate, current) {
  const a = parseVersion(candidate);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

// github answers /releases/latest with a redirect to /releases/tag/<tag>.
// Unlike the api that has no per ip request limit.
function tagFromLocation(location) {
  const m = String(location || '').match(/\/releases\/tag\/([\w.+-]+)$/);
  return m ? m[1] : null;
}

function latestTag(repo, timeoutMs) {
  return new Promise((resolve) => {
    const req = https.request(
      'https://github.com/' + repo + '/releases/latest',
      { method: 'HEAD', headers: { 'User-Agent': 'veil-quickminer' } },
      (res) => {
        res.resume();
        resolve(tagFromLocation(res.headers.location));
      }
    );
    req.setTimeout(timeoutMs || 10000, () => req.destroy(new Error('timeout')));
    req.on('error', () => resolve(null));
    req.end();
  });
}

// {version, url} when there is something newer, else null
async function check(repo, current, getTag) {
  const tag = await (getTag || latestTag)(repo);
  if (!tag || !isNewer(tag, current)) return null;
  return {
    version: parseVersion(tag).join('.'),
    url: 'https://github.com/' + repo + '/releases/tag/' + encodeURIComponent(tag),
  };
}

module.exports = { check, latestTag, isNewer, parseVersion, tagFromLocation };
