#!/usr/bin/env node
// Template E, root family (prototype): one page of characters that share a part with a meaning. Here: 口, mouth.
//   node tools/templates/make_template_e.js   (needs playwright) -> print/templates/template-e-mouth.pdf
// The shared part is black and the rest grey, so the child sees the root first.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', '..');
require(path.join(root, 'data', 'sheets.js'));
const data = globalThis.HZ_SHEETS.chars;

const FAMILY = { part: '口', py: 'kǒu', en: 'mouth', zh: '嘴巴', strokes: 3 };   // 口 is the first 3 strokes of each
const DOES = [['吃', 'eat', '吃饭'], ['喝', 'drink', '喝水'], ['叫', 'call out', '叫好'], ['唱', 'sing', '唱歌']];
const SOUNDS = [['呢', 'and you?'], ['啊', 'wow!'], ['吗', 'asks yes or no'], ['吧', 'let’s']];
const SENTENCES = ['你好□？', '我很好，你□？', '我们走□！', '好大□！'];
const FIND = '叫树喝妈听地唱马';

const glyph = (ch, size, strong = FAMILY.strokes) => `<svg width="${size}in" height="${size}in" viewBox="0 0 1024 1024"><g transform="translate(0 900) scale(1 -1)">${
  data[ch].strokes.map((d, i) => `<path d="${d}" fill="${i < strong ? '#111' : '#bdbdbd'}"/>`).join('')}</g></svg>`;
const plain = (ch, size) => glyph(ch, size, data[ch].strokes.length);
const boxes = n => `<div class="boxes">${'<i></i>'.repeat(n)}</div>`;
const font = f => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', f)).toString('base64')}) format('woff2')`;
const css = `@font-face{font-family:K;src:${font('wenkai-subset.woff2')}}@font-face{font-family:P;src:${font('playpen-sans-latin-400.woff2')};unicode-range:U+0000-00FF}
@font-face{font-family:P;src:${font('playpen-sans-latin-ext-400.woff2')};unicode-range:U+0100-02BA}
@page{size:letter;margin:0}body{margin:0;font:14px P,K,sans-serif;color:#111}
.pg{width:8.5in;height:11in;box-sizing:border-box;padding:.4in .55in;overflow:hidden}
header{display:flex;justify-content:space-between;font-weight:700}
.hero{display:flex;align-items:center;gap:.25in;border:3px solid #111;border-radius:18px;padding:.05in .25in;margin:.1in 0 .12in}
.hero b{font:400 30px P,K}.hero p{margin:2px 0}
h2{font:700 16px P,K;margin:.1in 0 .05in;border-bottom:2px solid #111}
.row{display:flex;align-items:center;gap:.16in;height:1.05in}.row .say{width:1.7in}.row .say b{font-size:17px}
.boxes{display:flex}.boxes i{width:.98in;height:.98in;border:2px solid #111;margin-right:-2px;
 background:linear-gradient(#bbb,#bbb) center/100% 1px no-repeat,linear-gradient(#bbb,#bbb) center/1px 100% no-repeat}
.bank{display:flex;justify-content:space-between}.bank div{display:flex;align-items:center;gap:6px}
.lines{display:grid;grid-template-columns:1fr 1fr;gap:.08in .3in;margin-top:.08in;font:26px K}
.lines div{display:flex;align-items:center;gap:2px}.blank{display:inline-block;width:.68in;height:.68in;border:2px solid #111}
.find{display:flex;justify-content:space-between;padding:.04in .1in}`;

const html = `<meta charset="utf-8"><style>${css}</style><section class="pg">
<header><span>Learning Kangaroo · 部首家族 · Root family</span><span>Name ______________</span></header>
<div class="hero">${plain(FAMILY.part, 1.05)}<div><b>${FAMILY.part} ${FAMILY.py} = ${FAMILY.en}（${FAMILY.zh}）</b>
<p>看到口，想到嘴巴。 When you see 口, think of your mouth.</p></div></div>
<h2>① 嘴巴做的事 Things your mouth does</h2>
${DOES.map(([ch, en, word]) => `<div class="row">${glyph(ch, 1)}<div class="say"><b>${data[ch].py}</b><br>${en}<br>${word}</div>${boxes(4)}</div>`).join('')}
<h2>② 说话的小声音 Little sounds we say：选一个字，写进格子</h2>
<div class="bank">${SOUNDS.map(([ch, en]) => `<div>${glyph(ch, .62)}<span>${data[ch].py}<br>${en}</span></div>`).join('')}</div>
<div class="lines">${SENTENCES.map((s, i) => `<div>${i + 1}. ${s.replace('□', '<span class="blank"></span>')}</div>`).join('')}</div>
<h2>③ 找嘴巴：有口的字，圈起来。 Circle the ones with a mouth.</h2>
<div class="find">${[...FIND].map(ch => plain(ch, .72)).join('')}</div>
</section>`;

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage();
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  const spare = await p.evaluate(() => { const s = document.querySelector('.pg').getBoundingClientRect(); return s.bottom - document.querySelector('.find').getBoundingClientRect().bottom; });
  if (spare < 10) throw new Error('page too full by ' + Math.round(10 - spare) + 'px');
  await p.pdf({ path: path.join(root, 'print', 'templates', 'template-e-mouth.pdf'), preferCSSPageSize: true, printBackground: true });
  console.log('print/templates/template-e-mouth.pdf, spare px', Math.round(spare));
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
