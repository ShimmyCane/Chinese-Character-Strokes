#!/usr/bin/env node
// Adds to data/record.js. Characters only, never a name or an image.
//   node tools/record.js review --ok 大小 --forgot 爱 [--date 2026-12-30]
//   node tools/record.js sheet HZ2-01 --chars 人儿子 [--traced] [--date …]
//   node tools/record.js praise "乐：…" "妈：…"              (replaces the compliments shown)
//   node tools/record.js focus "竖弯钩…" "足字旁…"        (replaces the current practice focus)
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'data', 'record.js');
const src = fs.readFileSync(file, 'utf8');
const at = src.indexOf('globalThis.HZ_RECORD = ') + 'globalThis.HZ_RECORD = '.length;
const rec = JSON.parse(src.slice(at).trim().replace(/;$/, ''));
const [cmd, ...args] = process.argv.slice(2);
const flag = n => { const i = args.indexOf('--' + n); return i < 0 ? '' : args[i + 1] || ''; };
const stop = m => { console.error(m); process.exit(1); };
const date = flag('date') || new Date().toLocaleDateString('en-CA');
if (!/^\d{4}-\d\d-\d\d$/.test(date)) stop('date must be YYYY-MM-DD');
const known = new Set(rec.sheets.flatMap(s => [...s.chars]));
const hanzi = s => { if (!/^\p{Script=Han}*$/u.test(s)) stop('characters only: ' + s); return s; };
if (cmd === 'review') {
  const ok = hanzi(flag('ok')), forgot = hanzi(flag('forgot'));
  if (!ok && !forgot) stop('give --ok and/or --forgot');
  const bad = [...ok + forgot].filter(c => !known.has(c));
  if (bad.length) stop('not on any recorded sheet: ' + bad.join(''));
  if ([...ok].some(c => forgot.includes(c))) stop('a character is in both lists');
  rec.reviews.push({ date, ok, forgot });
} else if (cmd === 'sheet') {
  const code = args[0], chars = hanzi(flag('chars'));
  if (!code || code.startsWith('--') || !chars) stop('use: sheet CODE --chars 字字');
  rec.sheets.push({ date, code, how: args.includes('--traced') ? 'traced' : 'wrote', chars });
} else if (cmd === 'focus') {
  if (!args.length || args.length > 3) stop('give one to three lines');
  rec.focus = args;
} else if (cmd === 'praise') {
  if (!args.length || args.length > 8) stop('give one to eight lines');
  rec.praise = args;
} else stop('commands: review, sheet, praise, focus');
const list = a => a.length ? '[\n  ' + a.map(x => JSON.stringify(x)).join(',\n  ') + '\n ]' : '[]';
fs.writeFileSync(file, src.slice(0, at) + `{\n "sheets": ${list(rec.sheets)},\n "praise": ${list(rec.praise || [])},\n "focus": ${list(rec.focus)},\n "reviews": ${list(rec.reviews)}\n};\n`);
console.log('saved data/record.js');
