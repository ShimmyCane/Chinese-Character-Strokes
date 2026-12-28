#!/usr/bin/env node
// Adds to data/record.js. Characters and skills only, never a name or an image. --child a or b is required.
//   node tools/record.js review --child a --ok 大小 --forgot 爱 [--date 2026-12-30]
//   node tools/record.js skill --child a --what order|own --result alone|help|notyet [--date …]
//   node tools/record.js sheet HZ2-01 --child b --chars 人儿子 [--traced] [--date …]
//   node tools/record.js level --child b 4
//   node tools/record.js praise --child a "乐：…" "妈：…"      (replaces the compliments shown)
//   node tools/record.js focus --child a "竖弯钩…"              (replaces the practice points)
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'data', 'record.js');
const src = fs.readFileSync(file, 'utf8');
const at = src.indexOf('globalThis.HZ_RECORD = ') + 'globalThis.HZ_RECORD = '.length;
const all = JSON.parse(src.slice(at).trim().replace(/;$/, ''));
const [cmd, ...args] = process.argv.slice(2);
const stop = m => { console.error(m); process.exit(1); };
const flags = {}, rest = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--traced') flags.traced = true;
  else if (args[i].startsWith('--')) flags[args[i].slice(2)] = args[++i] || '';
  else rest.push(args[i]);
}
const rec = all[flags.child];
if (!rec) stop('give --child a or --child b');
const date = flags.date || new Date().toLocaleDateString('en-CA');
if (!/^\d{4}-\d\d-\d\d$/.test(date)) stop('date must be YYYY-MM-DD');
const hanzi = s => { if (!/^\p{Script=Han}*$/u.test(s)) stop('characters only: ' + s); return s; };
if (cmd === 'review') {
  const ok = hanzi(flags.ok || ''), forgot = hanzi(flags.forgot || '');
  if (!ok && !forgot) stop('give --ok and/or --forgot');
  if ([...ok].some(c => forgot.includes(c))) stop('a character is in both lists');
  rec.reviews.push({ date, ok, forgot });
} else if (cmd === 'skill') {
  if (!['order', 'own'].includes(flags.what) || !['alone', 'help', 'notyet'].includes(flags.result)) stop('use --what order|own --result alone|help|notyet');
  rec.skills.push({ date, what: flags.what, result: flags.result });
} else if (cmd === 'sheet') {
  const chars = hanzi(flags.chars || '');
  if (!rest[0] || !chars) stop('use: sheet CODE --child a --chars 字字');
  rec.sheets.push({ date, code: rest[0], how: flags.traced ? 'traced' : 'wrote', chars });
} else if (cmd === 'level') {
  if (!/^[1-5]$/.test(rest[0] || '')) stop('level is 1 to 5');
  rec.level = Number(rest[0]);
} else if (cmd === 'praise' || cmd === 'focus') {
  if (!rest.length || rest.length > (cmd === 'praise' ? 8 : 3)) stop('give the lines to show (praise up to 8, focus up to 3)');
  rec[cmd] = rest;
} else stop('commands: review, skill, sheet, level, praise, focus');
const list = a => a.length ? '[\n   ' + a.map(x => JSON.stringify(x)).join(',\n   ') + '\n  ]' : '[]';
const one = c => `{\n  "level": ${c.level},\n  "sheets": ${list(c.sheets)},\n  "praise": ${list(c.praise)},\n  "focus": ${list(c.focus)},\n  "reviews": ${list(c.reviews)},\n  "skills": ${list(c.skills)}\n }`;
fs.writeFileSync(file, src.slice(0, at) + `{\n "a": ${one(all.a)},\n "b": ${one(all.b)}\n};\n`);
console.log('saved data/record.js');
