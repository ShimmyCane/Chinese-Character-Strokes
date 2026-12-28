#!/usr/bin/env node
// The weekly review sheets, like the Learning Kangaroo maths review: data/review_weeks.json -> print/review/*.pdf
//   node tools/make_review_sheets.js      (needs playwright)
// Front: 12 characters written from memory. Back: 6 words, this week's one point, and "circle your best".
// Only characters already written (data/record.js) may be asked for.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const R = require('../js/review-core.js');
require(path.join(root, 'data', 'sheets.js'));
require(path.join(root, 'data', 'record.js'));
const data = globalThis.HZ_SHEETS;
const learned = new Set(R.status(globalThis.HZ_RECORD).filter(c => c.learned).map(c => c.ch));
const weeks = JSON.parse(fs.readFileSync(path.join(root, 'data', 'review_weeks.json'), 'utf8'));
const py = ch => data.chars[ch].py;

function check(w) {
  const asked = [...w.front.map(f => f[0]), ...w.words.flatMap(x => [...x[0]]), ...w.focus.chars];
  const bad = asked.filter(c => !learned.has(c));
  if (bad.length) throw new Error(`week ${w.week}: not written yet: ${bad.join('')}`);
  const answers = new Set([...w.front.map(f => f[0]), ...w.words.flatMap(x => [...x[0]])]);
  for (const [ch, clue] of w.front) {
    const gives = [...clue].filter(c => answers.has(c));
    if (!clue.includes('□') || gives.length) throw new Error(`week ${w.week}: the clue for ${ch} gives away ${gives.join('')}`);
  }
}
const boxes = (n, cls) => `<div class="boxes ${cls}">${'<i></i>'.repeat(n)}</div>`;
function page(w, side, body, key) {
  return `<section class="pg"><header><div><b>Learning Kangaroo #LK-HZR-0${w.week} · ${side}</b><h1>复习 · week ${w.week}</h1></div><span>Name ______________</span></header>${body}
<footer>加油，下一个字在等你。</footer>${key ? `<p class="key">${key}</p>` : ''}</section>`;
}
function sheet(w) {
  const front = `<p class="say">看拼音，写出方框里的字。 Write the missing character.</p><div class="front">${w.front.map(([ch, clue], i) =>
    `<div><b>${i + 1}. ${py(ch)}</b> <span>${clue}</span>${boxes(1, 'big')}</div>`).join('')}</div>`;
  const back = `<p class="say">写词语。 Write the word.</p><div class="words">${w.words.map(([word, en], i) =>
    `<div><b>${i + 1}. ${[...word].map(py).join(' ')}</b> <em>${en}</em>${boxes(2, '')}</div>`).join('')}</div>
<div class="focus"><b>这个星期练一样：${w.focus.zh}</b><em>${w.focus.en} · ${[...w.focus.chars].map(py).join(' ')}</em>${boxes(6, '')}<p>最喜欢哪一个？画一个圈。 Circle your best one.</p></div>`;
  return page(w, 'front', front, w.front.map((f, i) => `${i + 1} ${f[0]}`).join('　')) +
    page(w, 'back', back, w.words.map((x, i) => `${i + 1} ${x[0]}`).join('　'));
}
const font = f => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', f)).toString('base64')}) format('woff2')`;
const css = () => `@font-face{font-family:K;src:${font('wenkai-subset.woff2')}}@font-face{font-family:P;src:${font('playpen-sans-latin-400.woff2')};unicode-range:U+0000-00FF}
@font-face{font-family:P;src:${font('playpen-sans-latin-ext-400.woff2')};unicode-range:U+0100-02BA}
@page{size:letter;margin:0}body{margin:0;font:15px P,K,sans-serif;color:#111}
.pg{width:8.5in;height:11in;box-sizing:border-box;padding:.5in .6in;position:relative;overflow:hidden;break-after:page}
header{display:flex;justify-content:space-between;align-items:flex-end}h1{font:400 26px P,K;margin:2px 0 0}
.say{margin:14px 0 8px}b{font-weight:700}em{font-style:normal;color:#444}span{font-family:P,K}
.boxes{display:flex;margin-top:4px}.boxes i{width:1.1in;height:1.1in;border:2px solid #111;margin-right:-2px;
 background:linear-gradient(#bbb,#bbb) center/100% 1px no-repeat,linear-gradient(#bbb,#bbb) center/1px 100% no-repeat}
.boxes.big i{width:1.45in;height:1.45in}
.front{display:grid;grid-template-columns:repeat(3,1fr);gap:.2in .1in}.front span{font-size:21px;margin-left:8px}
.words{display:grid;grid-template-columns:1fr 1fr;gap:.18in}
.focus{margin-top:.35in;border-top:2px dashed #999;padding-top:.15in}.focus em{display:block}
footer{position:absolute;right:.6in;bottom:.5in;font-size:12px}
.key{position:absolute;left:.6in;bottom:.3in;margin:0;font:12px K;color:#888;transform:rotate(180deg)}`;

(async () => {
  weeks.forEach(check);
  const out = path.join(root, 'print', 'review');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const p = await browser.newPage();
  const write = async (name, body) => {
    await p.setContent(`<meta charset="utf-8"><style>${css()}</style>${body}`, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll('.pg')].filter(s => {
      const end = s.querySelector('footer').getBoundingClientRect().top;
      return [...s.querySelectorAll('.boxes')].some(b => b.getBoundingClientRect().bottom > end);
    }).length);
    if (over) throw new Error(`${name}: ${over} page(s) too full`);
    await p.pdf({ path: path.join(out, name), preferCSSPageSize: true, printBackground: true });
    console.log('print/review/' + name);
  };
  for (const w of weeks) await write(`week-${w.week}.pdf`, sheet(w));
  await write('all-weeks.pdf', weeks.map(sheet).join(''));
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
