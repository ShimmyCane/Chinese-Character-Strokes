// Checks the site's navigation: node tools/test_site.js
// - every page (.html) loads js/site.js, and its path to it is right
// - every page listed in js/site.js exists
// - the newest changelog line in js/site.js is for its version
// - the translations cover the page list and data/i18n.js was built from data/i18n.json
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
for (const [, p] of site.matchAll(/path: '([^'#]+)/g)) if (!p.startsWith('https:') && !fs.existsSync(path.join(root, p))) fail(`js/site.js lists ${p}, which does not exist`);
const version = site.match(/VERSION = '([^']+)'/)[1];
if (!site.includes(`CHANGELOG = [\n  '${version} `)) fail(`no changelog line for ${version} at the top of js/site.js`);
const words = JSON.parse(read('data/i18n.json'));
for (const [, t] of site.matchAll(/(?:title|name|note): '([^']+)'/g)) {
  const bare = t.replace(/^[^\p{L}\p{N}]+/u, '');
  if (!words[t] && !words[bare]) fail(`no translation in data/i18n.json for "${t}"`);
}
const built = { window: {} };
new (require('vm').Script)(read('data/i18n.js')).runInNewContext(built);
for (const [k, v] of Object.entries(words)) if (v.en && v.en !== k && built.window.I18N.en[k] !== v.en) { fail(`data/i18n.js is old (python3 tools/build_i18n.py): ${k}`); break; }
if (!fails) console.log(`OK: ${pages.length} pages have navigation`);
process.exit(fails ? 1 : 0);
