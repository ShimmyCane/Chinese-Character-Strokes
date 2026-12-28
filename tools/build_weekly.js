#!/usr/bin/env node
// Checks the weekly-sheet content and builds data/weekly.js from data/families/*.json and data/sentences.json.
//   node tools/build_weekly.js                  check and build
//   node tools/build_weekly.js --preview kou    also write out/preview-kou.pdf (needs playwright)
//   node tools/build_weekly.js --preview kou --level 3 --week 1 --child b
// How to write content: tools/WEEKLY_CONTENT.md
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'data', 'sheets.js'));
const W = require('../js/weekly.js');
const sheets = globalThis.HZ_SHEETS;
const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
let bad = [];
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')); } catch (e) { bad.push(f + ': ' + e.message); return null; } };
const ids = fs.readdirSync(path.join(root, 'data', 'families')).filter(f => f.endsWith('.json')).sort().map(f => f.slice(0, -5));
const families = ids.map(id => {
  const f = read(`data/families/${id}.json`);
  if (f) bad = bad.concat(W.checkFamily(sheets, f).map(m => `${id}.json ${m}`));
  return f && { id, ...f };
}).filter(Boolean);
const sentences = fs.existsSync(path.join(root, 'data', 'sentences.json')) ? read('data/sentences.json') || [] : [];
bad = bad.concat(W.checkSentences(sheets, sentences));
for (const level of [3, 5]) {
  const n = sentences.filter(s => Array.isArray(s.parts) && [...s.parts.join('')].every(c => W.levels(sheets)[c] <= level)).length;
  if (n < 8) bad.push(`sentences.json: only ${n} sentences use level 1 to ${level} characters, give at least 8`);
}
if (bad.length) { console.error(bad.join('\n') + `\n${bad.length} problem(s)`); process.exit(1); }
fs.writeFileSync(path.join(root, 'data', 'weekly.js'), '// Written by tools/build_weekly.js. Edit data/families/*.json and data/sentences.json.\nglobalThis.HZ_WEEKLY = ' + JSON.stringify({ families, sentences }) + ';\n');
console.log(`OK: ${families.length} families, ${sentences.length} sentences -> data/weekly.js`);

const id = flag('preview');
if (id) (async () => {
  const { chromium } = require('playwright');
  const fam = families.find(f => f.id === id);
  if (!fam) throw new Error('no family ' + id);
  const level = Number(flag('level', 5));
  const p = W.plan({ families: [fam], sentences }, sheets, { level }, [], Number(flag('week', 0)), 0);
  const font = (f, name) => `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', f)).toString('base64')}) format('woff2')}`;
  const html = `<meta charset="utf-8"><style>${font('wenkai-subset.woff2', 'WenKai Sub')}${font('playpen-sans-latin-400.woff2', 'Playpen Sans')}
@page{size:letter;margin:0}body{margin:0}${fs.readFileSync(path.join(root, 'css', 'weekly.css'), 'utf8')}</style>${W.front(sheets, p, flag('child', 'A'))}${W.back(sheets, p, flag('child', 'A'))}`;
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const over = await page.evaluate(() => [...document.querySelectorAll('.wk')].map(s => Math.round(s.lastElementChild.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom)));
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  await page.pdf({ path: path.join(root, 'out', `preview-${id}.pdf`), preferCSSPageSize: true, printBackground: true });
  await browser.close();
  if (over.some(x => x > 0)) throw new Error(`too full: front/back over by ${over.join('/')} px`);
  console.log(`out/preview-${id}.pdf`);
})().catch(e => { console.error(e.message); process.exit(1); });
