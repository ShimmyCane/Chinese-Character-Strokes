// Checks the worksheet data, pages and catalog: node tools/test_sheets.js
// - levels 1 to 4 have 60 different characters and level 5 has 70, as in the Sudoku game
// - graded levels G1 to G5 have 200 each, share none, cover the school list and keep their stroke limit
// - every character has pinyin, 部首 and 结构; its words and sentence, if any, contain it
// - one stroke name for every stroke, and each name is a real one
// - 两 matches the school sheet it was copied from (部首 一, 7 画, 独体)
// - every sheet draws two sides; each character is on exactly one sheet, with an empty box to write in,
//   and nothing runs off the page
// - worksheets.json lists the same sheets, and each has its two-page PDF and a link in the library
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'data', 'sheets.js'));
const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
const data = globalThis.HZ_SHEETS;

const NAMES = new Set('横 竖 撇 点 捺 提 横折 横钩 横撇 横折钩 横折提 横折弯钩 横斜钩 横撇弯钩 横折折折钩 竖钩 竖提 竖折 竖弯 竖弯钩 竖折折钩 横折弯 竖折撇 横折折撇 撇折 撇点 弯钩 斜钩 卧钩'.split(' '));
let fails = 0;
const fail = msg => { fails++; console.log('FAIL', msg); };

const codes = [];
for (const level of data.levels) {
  const chars = [...level.chars];
  if (new Set(chars).size !== chars.length) fail(`level ${level.id}: a character appears twice`);
  const want = level.set === 'graded' ? 200 : [60, 60, 60, 60, 70][level.id - 1];
  if (want && chars.length !== want) fail(`level ${level.id}: ${chars.length} characters, not ${want}`);
  for (const ch of chars) {
    const c = data.chars[ch];
    if (!c) { fail(`${ch}: no data (run tools/build_sheets.js)`); continue; }
    for (const k of ['py', 'rad', 'struct']) if (!c[k]) fail(`${ch}: no ${k}`);
    if (!c.words.every(w => w.includes(ch))) fail(`${ch}: words ${c.words.join(' ')}`);
    if (c.say && !c.say.includes(ch)) fail(`${ch}: the sentence does not use it`);
    if (c.names.length !== c.strokes.length || c.medians.length !== c.strokes.length) fail(`${ch}: ${c.names.length} names, ${c.strokes.length} strokes`);
    c.names.forEach((n, i) => { if (!NAMES.has(n)) fail(`${ch} stroke ${i + 1}: unknown name ${n}`); });
  }
  const sheets = Draw.sheetsOf(data, level.id), pages = Draw.pages(data, sheets);
  codes.push(...sheets.map(s => s.code));
  if (sheets.flatMap(s => s.chars).join('') !== level.chars) fail(`level ${level.id}: the sheets do not hold each character once, in order`);
  if (pages.length !== sheets.length * 2) fail(`level ${level.id}: ${pages.length} pages for ${sheets.length} sheets`);
  pages.forEach((p, i) => { if (/undefined|NaN/.test(p)) fail(`level ${level.id} page ${i + 1} has undefined or NaN`); });
  for (const s of sheets) for (const page of s.pages) {
    for (const b of page) if (b.rows * 8 <= data.chars[b.ch].strokes.length) fail(`${s.code} ${b.ch}: no empty box`);
    const height = page.reduce((sum, b) => sum + 18 + b.rows * 97.5 + 4, 0);
    if (height > 970) fail(`${s.code}: the rows are ${height} units tall, more than the page`);
  }
  console.log(`level ${level.id}: ${chars.length} characters, ${sheets.length} two-sided sheets`);
}
const graded = data.levels.filter(l => l.set === 'graded'), inGraded = graded.flatMap(l => [...l.chars]);
if (graded.length !== 5) fail(`${graded.length} graded levels, not 5`);
if (new Set(inGraded).size !== inGraded.length) fail('a character is in two graded levels');
const notGraded = data.levels.filter(l => !l.set).flatMap(l => [...l.chars]).filter(ch => !inGraded.includes(ch));
if (notGraded.length) fail('school characters not in a graded level: ' + notGraded.join(''));
graded.forEach((l, i) => {
  const over = [...l.chars].filter(ch => data.chars[ch] && data.chars[ch].strokes.length > [7, 9, 11, 13, 99][i]);
  if (over.length) fail(`${l.id}: too many strokes: ${over.join('')}`);
});
const sayings = data.sayings || { sheets: {}, bank: [] };
if (sayings.bank.length !== 200) fail(`the bank has ${sayings.bank.length} sayings, not 200`);
for (const code of codes) if (!sayings.sheets[code]) fail(`${code}: no saying of its own`);
for (const [code, s] of Object.entries(sayings.sheets)) {
  if (!codes.includes(code)) fail(`saying for ${code}, which is not a sheet`);
  if ([...s.zh].length > 24 || [...s.en].length > 90) fail(`${code}: saying too long`);
}
const two = data.chars['两'];
if (!two || two.rad !== '一' || two.struct !== '独体' || two.names.join(' ') !== '横 竖 横折钩 撇 点 撇 点') fail('两 does not match the school sheet');
const listedAll = JSON.parse(fs.readFileSync(path.join(root, 'worksheets.json'), 'utf8')).sheets;
const listed = listedAll.filter(s => s.script !== 'traditional').map(s => s.code);
if (listed.join() !== codes.join()) fail('worksheets.json does not match the sheets (run tools/build_sheets.js)');
// traditional glyphs can have more strokes, so they can need more sheets; check the list is its own, with -T codes
const trad = listedAll.filter(s => s.script === 'traditional');
if (!trad.length || trad.some(s => !s.code.endsWith('-T'))) fail('worksheets.json: traditional sheets must have -T codes');
if (new Set(trad.flatMap(s => [...s.chars])).size !== new Set(listedAll.filter(s => s.script !== 'traditional').flatMap(s => [...s.chars])).size) fail('worksheets.json: the traditional sheets do not cover the same characters');
const library = fs.readFileSync(path.join(root, 'print', 'index.html'), 'utf8');
for (const code of codes) {
  const file = path.join(root, 'print', code + '.pdf');
  if (!fs.existsSync(file) || !library.includes(`"print/${code}.pdf"`)) { fail(`${code}: no PDF or not in the library (run tools/make_worksheets.js --publish)`); continue; }
  const pages = (fs.readFileSync(file, 'latin1').match(/\/Type\s*\/Page\b/g) || []).length;
  if (pages !== 2) fail(`${code}.pdf has ${pages} pages`);
}
// a level with its own sheet groups must use each of its characters once, in those groups
for (const level of data.levels.filter(l => l.sheets)) {
  if (level.sheets.join('') !== level.chars) fail(`level ${level.id}: sheets do not add up to its characters`);
}
if (!fails) console.log('OK: sheet checks passed');
process.exit(fails ? 1 : 0);
