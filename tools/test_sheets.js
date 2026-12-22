// Checks the worksheet data and pages: node tools/test_sheets.js
// - each level has 60 different characters
// - every character has pinyin, words that contain it, a sentence that contains it, a tip, 部首 and 结构
// - one stroke name for every stroke, and each name is a real one
// - 两 matches the school sheet it was copied from (部首 一, 7 画, 独体)
// - every sheet draws, two sides each, with nothing undefined on it
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'data', 'sheets.js'));
const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
const data = globalThis.HZ_SHEETS;

const NAMES = new Set('横 竖 撇 点 捺 提 横折 横钩 横撇 横折钩 横折提 横折弯钩 横斜钩 横撇弯钩 横折折折钩 竖钩 竖提 竖折 竖弯 竖弯钩 竖折折钩 撇折 撇点 弯钩 斜钩 卧钩'.split(' '));
let fails = 0;
const fail = msg => { fails++; console.log('FAIL', msg); };

for (const level of data.levels) {
  const chars = [...level.chars];
  if (chars.length !== 60 || new Set(chars).size !== 60) fail(`level ${level.id}: ${chars.length} characters, ${new Set(chars).size} different`);
  for (const ch of chars) {
    const c = data.chars[ch];
    if (!c) { fail(`${ch}: no data (run tools/build_sheets.js)`); continue; }
    for (const k of ['py', 'tip', 'say', 'rad', 'struct', 'like']) if (!c[k]) fail(`${ch}: no ${k}`);
    if (!c.words.length || !c.words.every(w => w.includes(ch))) fail(`${ch}: words ${c.words.join(' ')}`);
    if (!c.say.includes(ch)) fail(`${ch}: the sentence does not use it`);
    if (c.names.length !== c.strokes.length || c.medians.length !== c.strokes.length) fail(`${ch}: ${c.names.length} names, ${c.strokes.length} strokes`);
    c.names.forEach((n, i) => { if (!NAMES.has(n)) fail(`${ch} stroke ${i + 1}: unknown name ${n}`); });
  }
  const sheets = Draw.sheetsOf(data, level.id), pages = Draw.pages(data, sheets);
  if (pages.length !== sheets.length * 2) fail(`level ${level.id}: ${pages.length} pages for ${sheets.length} sheets`);
  pages.forEach((p, i) => { if (/undefined|NaN/.test(p)) fail(`level ${level.id} page ${i + 1} has undefined or NaN`); });
  console.log(`level ${level.id}: ${chars.length} characters, ${sheets.length} two-sided sheets`);
}
const two = data.chars['两'];
if (!two || two.rad !== '一' || two.struct !== '独体' || two.names.join(' ') !== '横 竖 横折钩 撇 点 撇 点') fail('两 does not match the school sheet');
if (!fails) console.log('OK: sheet checks passed');
process.exit(fails ? 1 : 0);
