// Checks the site's navigation: node tools/test_site.js
// - every page (.html) loads js/site.js, and its path to it is right
// - every page listed in js/site.js exists
// - the version in js/site.js matches js/app.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let fails = 0;
const fail = msg => { fails++; console.log('FAIL', msg); };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

const pages = [];
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const p = path.posix.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'out', '.git', 'research'].includes(e.name)) walk(p); }
    else if (p.endsWith('.html')) pages.push(p);
  }
})('');

for (const f of pages) {
  const html = read(f);
  const m = html.match(/<script src="([^"]*js\/site\.js)"/);
  if (!m) { fail(`${f}: does not load js/site.js`); continue; }
  const base = (html.match(/<base href="([^"]*)"/) || [])[1] || '';
  if (path.posix.join(path.posix.dirname(f), base, m[1]) !== 'js/site.js') fail(`${f}: wrong path ${m[1]}`);
}
const site = read('js/site.js');
for (const [, p] of site.matchAll(/path: '([^'#]+)/g)) if (!fs.existsSync(path.join(root, p))) fail(`js/site.js lists ${p}, which does not exist`);
const version = f => read(f).match(/VERSION = '([^']+)'/)[1];
if (version('js/site.js') !== version('js/app.js')) fail('version differs between js/site.js and js/app.js');
if (!fails) console.log(`OK: ${pages.length} pages have navigation`);
process.exit(fails ? 1 : 0);
