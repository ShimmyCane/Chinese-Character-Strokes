#!/usr/bin/env node
// Prototype pages for template D (word flower: one main character) and F (match up), from data/template_samples.json.
//   node tools/templates/make_ideas.js      (needs playwright) -> print/templates/ideas/*.pdf
// The words are data, so a small model can write new pages; only characters in levels 1 to 5 are allowed.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', '..');
require(path.join(root, 'data', 'sheets.js'));
const W = require('../../js/weekly.js');
const sheets = globalThis.HZ_SHEETS;
const S = JSON.parse(fs.readFileSync(path.join(root, 'data', 'template_samples.json'), 'utf8'));
const lv = W.levels(sheets);

// every word in a flower holds its main character once or more, and stays within the sheet's level
const errors = [];
const known = (word, level) => [...word].every(c => sheets.chars[c] && lv[c] && lv[c] <= level);
for (const f of S.flower) {
  if (f.words.length !== 6) errors.push(f.centre + ': needs 6 words');
  for (const [w] of f.words) if (!w.includes(f.centre) || w.length < 2 || w.length > 3 || !known(w, f.level)) errors.push(f.centre + ': ' + w);
}
if (S.match.length !== 8 || !S.match.every(m => known(m[0], 5)) || new Set(S.match.map(m => sheets.chars[m[0]].py)).size !== 8) errors.push('match: 8 characters with different pinyin');
if (errors.length) { console.error('check data/template_samples.json: ' + errors.join(', ')); process.exit(1); }

const py = c => [...c].map(x => sheets.chars[x].py).join(' ');
const g = (c, size) => W.glyph(sheets, c, size);
const box = (size, inner = '') => `<i class="b" style="width:${size}in;height:${size}in">${inner}</i>`;
const boxes = (n, size) => `<span class="bs">${Array.from({ length: n }, () => box(size)).join('')}</span>`;
const mix = (a, step) => a.map((_, i) => a[(i * step + 1) % a.length]);   // a fixed shuffle: step and length share no factor
const page = (title, say, body, key = '') => `<section class="wk"><header><span>Learning Kangaroo · ${title}</span><span>Name ______________</span></header>
<p class="say">${say}</p>${body}${key ? `<p class="key">${key}</p>` : ''}</section>`;

const flower = f => page('D 词花 Word flower', `中间的字是「${f.centre}」。看拼音，写出整个词。 Write each whole word; “${f.centre}” can come first or last.`,
  `<div class="flower"><div class="centre">${g(f.centre, 1.25)}<b>${py(f.centre)}</b></div>${f.words.map(([word, en], i) =>
    `<div class="petal p${i}"><span class="bs">${[...word].map(c => `<span class="cell"><small>${py(c)}</small>${box(.74, c === f.centre ? g(c, .62) : '')}</span>`).join('')}</span><small>${en}</small></div>`).join('')}</div>
<h2>选一个词，写一句话。 Choose one word and write a sentence.</h2>${boxes(11, .66)}<br>${boxes(11, .66)}<h2>画一画。 Draw it.</h2><div class="draw"></div>`,
  f.words.map(w => w[0]).join('　'));
const match = () => page('F 对对碰 Match up', '用线把拼音、字和意思连起来。 Draw lines to match.', `<div class="match"><div>${mix(S.match, 3).map(m => `<p>${py(m[0])} •</p>`).join('')}</div>
<div>${S.match.map(m => `<p>• ${g(m[0], .62)} •</p>`).join('')}</div><div>${mix(S.match, 5).map(m => `<p>• ${m[1]}</p>`).join('')}</div></div>
<h2>连好了，看拼音写出来。 Now write them.</h2><div class="write">${mix(S.match, 7).map(m => `<span>${py(m[0])}<br>${box(.82)}</span>`).join('')}</div>`, mix(S.match, 7).map(m => m[0]).join('　'));
const PAGES = { 'd-word-flower': () => S.flower.map(flower), 'f-match': () => [match()] };

const font = (f, name, range = '') => `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', f)).toString('base64')}) format('woff2')${range}}`;
const css = font('wenkai-subset.woff2', 'WenKai Sub') + font('playpen-sans-latin-400.woff2', 'Playpen Sans', ';unicode-range:U+0000-00FF') +
  font('playpen-sans-latin-ext-400.woff2', 'Playpen Sans', ';unicode-range:U+0100-02BA') +
  fs.readFileSync(path.join(root, 'css', 'weekly.css'), 'utf8') + `
@page{size:letter;margin:0}body{margin:0}.wk{position:relative}.wk .say{margin:8px 0}
.b{display:inline-flex;align-items:center;justify-content:center;border:2px solid #111;margin-right:-2px;flex:none;box-sizing:border-box;
 background:linear-gradient(#ccc,#ccc) center/100% 1px no-repeat,linear-gradient(#ccc,#ccc) center/1px 100% no-repeat}.bs{display:inline-flex;vertical-align:middle}
.key{position:absolute;left:.55in;bottom:.2in;margin:0;font-size:11px;color:#888;transform:rotate(180deg)}
.flower{position:relative;height:4.5in}.centre{position:absolute;left:2.85in;top:1.4in;width:1.7in;height:1.7in;border:3px solid #111;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center}
.petal{position:absolute;width:2.55in;height:1.35in;border:2px solid #111;border-radius:40px;display:flex;flex-direction:column;align-items:center;justify-content:center}.wk .petal small{margin:0}.cell{display:flex;flex-direction:column;align-items:center}
.p0{left:0;top:.05in}.p1{right:0;top:.05in}.p2{left:0;top:1.57in}.p3{right:0;top:1.57in}.p4{left:0;top:3.09in}.p5{right:0;top:3.09in}
.wk .draw{height:1.2in}
.match{display:flex;justify-content:space-between;padding:0 .3in}.match p{height:.72in;margin:0;display:flex;align-items:center;gap:8px;font-size:20px}
.write{display:grid;grid-template-columns:repeat(4,1fr);gap:.14in;text-align:center}`;

(async () => {
  const out = path.join(root, 'print', 'templates', 'ideas');
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  const full = [];
  for (const [name, make] of Object.entries(PAGES)) {
    const pages = make();
    await tab.setContent(`<meta charset="utf-8"><style>${css}.wk+.wk{break-before:page}</style>${pages.join('')}`, { waitUntil: 'load' });
    const over = await tab.evaluate(async () => {
      await document.fonts.ready;
      return Math.max(...[...document.querySelectorAll('.wk')].flatMap(wk => [...wk.children].filter(e => !e.classList.contains('key'))
        .map(e => e.getBoundingClientRect().bottom - (wk.getBoundingClientRect().bottom - 28))));
    });
    if (over > 0) full.push(`${name} by ${Math.round(over)}px`);
    await tab.pdf({ path: path.join(out, `template-${name}.pdf`), preferCSSPageSize: true, printBackground: true });
  }
  await browser.close();
  if (full.length) throw new Error('too full: ' + full.join(', '));
  console.log('print/templates/ideas/: ' + Object.keys(PAGES).length + ' PDFs');
})().catch(e => { console.error(e.message); process.exit(1); });
