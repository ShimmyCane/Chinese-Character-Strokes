#!/usr/bin/env node
// Sample pages for the template ideas D2, F2 and G to K, from data/template_samples.json.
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

// every character the pages ask her or him to read or write, except the look-alikes in "find"
const used = [...S.flower.flatMap(f => [f.centre, ...f.petals.map(p => p[0])]), ...S.comic.flatMap(c => [c.when, ...c.words]),
  ...S.strokes.chars, ...S.strokes.pairs.flat(), ...S.find.map(f => f.target), ...S.join.map(j => j[0]), ...S.diary.map(d => d[1]), ...S.match.map(m => m[0])].join('');
const bad = [...new Set(used)].filter(c => !lv[c] || !sheets.chars[c]);
const noShape = [...new Set(S.find.flatMap(f => f.others))].filter(c => !sheets.chars[c]);
if (bad.length || noShape.length) { console.error('not available: ' + bad.join('') + noShape.join('')); process.exit(1); }

const py = c => [...c].map(x => sheets.chars[x].py).join(' ');
const g = (c, size) => W.glyph(sheets, c, size);
const part = (c, from, to, size) => `<svg class="crop" width="${size}in" height="${size}in" viewBox="0 0 1024 1024"><g transform="translate(0 900) scale(1 -1)">${sheets.chars[c].strokes.slice(from, to).map(d => `<path d="${d}"/>`).join('')}</g></svg>`;
const box = (size, inner = '') => `<i class="b" style="width:${size}in;height:${size}in">${inner}</i>`;
const boxes = (n, size) => `<span class="bs">${Array.from({ length: n }, () => box(size)).join('')}</span>`;
const mix = (a, step) => a.map((_, i) => a[(i * step + 1) % a.length]);   // a fixed shuffle: step and length share no factor
const page = (title, say, body, key = '') => `<section class="wk"><header><span>Learning Kangaroo · ${title}</span><span>Name ______________</span></header>
<p class="say">${say}</p>${body}${key ? `<p class="key">${key}</p>` : ''}</section>`;

const PAGES = {
  'd2-word-flower': () => page('词花 Word flower', '中间的字可以和谁做朋友？写出另一个字。 Finish each word.', S.flower.map(f =>
    `<div class="flower"><div class="centre">${g(f.centre, 1.15)}<b>${py(f.centre)}</b></div>${f.petals.map(([word, en], i) =>
      `<div class="petal p${i}"><span class="bs">${[...word].map((c, k) => box(.85, k === word.indexOf(f.centre) ? g(c, .72) : '')).join('')}</span><small>${py(word)} · ${en}</small></div>`).join('')}</div>`).join('')
    , S.flower.flatMap(f => f.petals.map(p => p[0])).join('　')),
  'f2-picture-story': () => page('看图写话 My comic', '先画一画，再写一句话。可以用格子下面的词。 Draw, then write one sentence.', S.comic.map((c, i) =>
    `<div class="panel"><h2>${i + 1}. ${c.when} <small>${py(c.when)} · ${c.en}</small></h2><div class="draw"></div>${boxes(11, .66)}<p class="bank">${c.words.map(w => `<span>${w} <small>${py(w)}</small></span>`).join('')}</p></div>`).join('')),
  'g-stroke-count': () => page('笔画侦探 Stroke detective', '先猜有几画，再写，边写边大声数。 Guess, write and count out loud.', S.strokes.chars.map(c =>
    `<div class="row">${g(c, .95)}<b class="py">${py(c)}</b><span>猜<br>guess</span>${box(.7)}${boxes(3, .95)}<span>数<br>count</span>${box(.7)}</div>`).join('') +
    `<h2>哪一个笔画多？圈起来。 Which has more strokes?</h2><div class="pairs">${S.strokes.pairs.map(p => `<div>${g(p[0], .8)}${g(p[1], .8)}</div>`).join('')}</div>`
    , S.strokes.chars.map(c => c + ' ' + sheets.chars[c].strokes.length).join('　')),
  'h-find-it': () => page('火眼金睛 Sharp eyes', '长得很像，看仔细！圈出指定的字，数一数，再写。 Circle, count, write.', S.find.map((f, n) => {
    const cells = Array.from({ length: 24 }, (_, i) => ((i * 7 + n) % 24) < 8 ? f.target : f.others[(i * 5 + n) % f.others.length]);
    return `<h2>找出所有的「${f.target}」 ${py(f.target)}</h2><div class="grid">${cells.map(c => g(c, .62)).join('')}</div><div class="after"><span>有几个？How many?</span>${box(.62)}<span>写一写 Write it</span>${boxes(4, .72)}</div>`;
  }).join(''), S.find.map(f => f.target + ' 8').join('　')),
  'i-put-together': () => page('拼一拼 Build the character', '两块拼起来是什么字？写在格子里。 Put the two parts together.', `<div class="two">${S.join.map(([c, n, en]) =>
    `<div class="join"><span class="piece">${part(c, 0, n, .8)}</span><em>+</em><span class="piece">${part(c, n, undefined, .8)}</span><em>=</em>${box(1.1)}<small>${py(c)}<br>${en}</small></div>`).join('')}</div>` +
    '<h2>自己拼一个字，画出它的意思。 Build one of your own and draw what it means.</h2><div class="draw tall"></div>', S.join.map(j => j[0]).join('　')),
  'j-diary': () => page('我的一星期 My week', '每天用这个词写一句话，再画一张小画。 One sentence and one tiny picture a day.', S.diary.map(([day, word]) =>
    `<div class="day"><h2>${day}：用「${word}」 <small>${py(word)}</small></h2><div class="entry"><div class="draw small"></div><div>${boxes(9, .66)}<br>${boxes(9, .66)}</div></div></div>`).join('') +
    '<p>哪一句你最喜欢？画一颗星。 Star your favourite.</p>'),
  'k-match': () => page('对对碰 Match up', '用线把拼音、字和图意连起来。 Draw lines to match.', `<div class="match"><div>${mix(S.match, 3).map(m => `<p>${py(m[0])} •</p>`).join('')}</div>
<div>${S.match.map(m => `<p>• ${g(m[0], .62)} •</p>`).join('')}</div><div>${mix(S.match, 5).map(m => `<p>• ${m[1]}</p>`).join('')}</div></div>
<h2>连好了，看拼音写出来。 Now write them.</h2><div class="write">${mix(S.match, 7).map(m => `<span>${py(m[0])}<br>${box(.82)}</span>`).join('')}</div>`, mix(S.match, 7).map(m => m[0]).join('　'))
};

const font = (f, name, range = '') => `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', f)).toString('base64')}) format('woff2')${range}}`;
const css = font('wenkai-subset.woff2', 'WenKai Sub') + font('playpen-sans-latin-400.woff2', 'Playpen Sans', ';unicode-range:U+0000-00FF') +
  font('playpen-sans-latin-ext-400.woff2', 'Playpen Sans', ';unicode-range:U+0100-02BA') +
  fs.readFileSync(path.join(root, 'css', 'weekly.css'), 'utf8') + `
@page{size:letter;margin:0}body{margin:0}.wk{position:relative}.wk .say{margin:8px 0}
.b{display:inline-flex;align-items:center;justify-content:center;border:2px solid #111;margin-right:-2px;flex:none;box-sizing:border-box;
 background:linear-gradient(#ccc,#ccc) center/100% 1px no-repeat,linear-gradient(#ccc,#ccc) center/1px 100% no-repeat}.bs{display:inline-flex;vertical-align:middle}
.key{position:absolute;left:.55in;bottom:.2in;margin:0;font-size:11px;color:#888;transform:rotate(180deg)}
.flower{position:relative;height:4.45in}.centre{position:absolute;left:2.82in;top:1.45in;width:1.7in;height:1.7in;border:3px solid #111;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center}
.petal{position:absolute;width:2.3in;height:1.45in;border:2px solid #111;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center}.petal small,.wk .panel small{margin:0}
.p0{left:.25in;top:.25in}.p1{right:.25in;top:.25in}.p2{left:.25in;bottom:.25in}.p3{right:.25in;bottom:.25in}
.panel .draw{height:1.45in;margin-bottom:6px}.panel .bank{display:flex;gap:.3in;font-size:19px}
.g .row{height:1.1in}.row .py{width:.6in;font-size:17px}.row span{font-size:12px}.row .bs{margin:0 .1in}.wk .pairs{display:flex;justify-content:space-between}.pairs div{display:flex;gap:.1in;border:2px dashed #999;border-radius:12px;padding:4px 10px}
.grid{display:grid;grid-template-columns:repeat(8,1fr);justify-items:center;row-gap:2px}.after{display:flex;align-items:center;gap:.15in;margin-top:4px}
.two{display:grid;grid-template-columns:1fr 1fr;gap:.2in .1in}.join{display:flex;align-items:center;gap:5px}.piece{border:2px dashed #999;border-radius:10px;padding:2px}.join em{font-style:normal;font-size:24px}.wk .join small{margin:0 0 0 2px}
.wk .draw.tall{height:1.9in}.wk .draw.small{height:1.32in;width:1.32in;flex:none}.entry{display:flex;gap:.12in;align-items:center}
.match{display:flex;justify-content:space-between;padding:0 .3in}.match p{height:.72in;margin:0;display:flex;align-items:center;gap:8px;font-size:20px}
.write{display:grid;grid-template-columns:repeat(4,1fr);gap:.14in;text-align:center}`;

(async () => {
  const out = path.join(root, 'print', 'templates', 'ideas');
  const browser = await chromium.launch();
  const tab = await browser.newPage();
  let full = [];
  for (const [name, make] of Object.entries(PAGES)) {
    await tab.setContent(`<meta charset="utf-8"><style>${css}</style>${make().replace('class="wk"', `class="wk ${name[0]}"`)}`, { waitUntil: 'load' });
    const over = await tab.evaluate(async () => {
      await document.fonts.ready;
      // the two halves of a character are each centred in their own square
      document.querySelectorAll('svg.crop').forEach(s => {
        const b = s.querySelector('g').getBBox(), side = Math.max(b.width, b.height) * 1.15;
        const x = b.x + b.width / 2, y = 900 - (b.y + b.height / 2);
        s.setAttribute('viewBox', `${x - side / 2} ${y - side / 2} ${side} ${side}`);
      });
      const wk = document.querySelector('.wk'), limit = wk.getBoundingClientRect().bottom - 28;
      return Math.max(...[...wk.children].filter(e => !e.classList.contains('key')).map(e => e.getBoundingClientRect().bottom - limit));
    });
    if (over > 0) full.push(`${name} by ${Math.round(over)}px`);
    await tab.pdf({ path: path.join(out, `template-${name}.pdf`), preferCSSPageSize: true, printBackground: true });
  }
  await browser.close();
  if (full.length) throw new Error('too full: ' + full.join(', '));
  console.log('print/templates/ideas/: ' + Object.keys(PAGES).length + ' pages');
})().catch(e => { console.error(e.message); process.exit(1); });
