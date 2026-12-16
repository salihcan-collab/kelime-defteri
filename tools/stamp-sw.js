/* Writes the service worker's VERSION: a fingerprint of every file the app
   ships, so that any change to any of them is a new version the installed app
   will fetch.

     node tools/stamp-sw.js          write it
     node tools/stamp-sw.js --check  only say whether it is current (exit 1 if not)

   The list of files is read out of sw.js itself — there is one list, and it
   is the one the service worker caches. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SW = path.join(ROOT, 'sw.js');

function shellFiles(src) {
  const block = /const SHELL = \[([\s\S]*?)\];/.exec(src);
  if (!block) throw new Error('sw.js has no SHELL list');
  return block[1].match(/'([^']+)'/g).map(s => s.slice(1, -1))
    .filter(f => f !== './');                 /* the same page as index.html */
}

function fingerprint(src) {
  const hash = crypto.createHash('sha256');
  shellFiles(src).forEach(f => {
    const full = path.join(ROOT, f);
    if (!fs.existsSync(full)) throw new Error('sw.js lists ' + f + ', which does not exist');
    hash.update(f + '\0');
    hash.update(fs.readFileSync(full));
    hash.update('\0');
  });
  return hash.digest('hex').slice(0, 12);
}

function current(src) {
  const m = /const VERSION = '([0-9a-f]+)';/.exec(src);
  return m ? m[1] : null;
}

if (require.main === module) {
  const src = fs.readFileSync(SW, 'utf8');
  const want = fingerprint(src);
  const have = current(src);
  if (process.argv.includes('--check')) {
    console.log(have === want ? 'sw.js VERSION is current (' + want + ')'
                              : 'sw.js VERSION is stale: ' + have + ', the files say ' + want);
    process.exit(have === want ? 0 : 1);
  }
  if (have === want) { console.log('sw.js VERSION already current (' + want + ')'); process.exit(0); }
  fs.writeFileSync(SW, src.replace(/const VERSION = '[0-9a-f]+';/, "const VERSION = '" + want + "';"));
  console.log('sw.js VERSION ' + have + ' → ' + want);
}

module.exports = { shellFiles, fingerprint, current };
