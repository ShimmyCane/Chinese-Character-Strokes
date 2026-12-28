// Makes the print-ready worksheets: two-sided Letter portrait, Ying's template (see js/sheet-draw.js).
//
//   node tools/make_worksheets.js                    every level      -> out/level-1.html, out/level-2.html
//   node tools/make_worksheets.js --level 1          one level
//   node tools/make_worksheets.js --level 1 --sheet 2                 one sheet (2 pages)
//   node tools/make_worksheets.js --chars 两个大人   your own pick (any characters in data/levels.json)
//   --flip short   if your printer turns the page on the short edge (the backs are turned upside down)
//   --pdf          also write a PDF (needs Playwright: npm install playwright)
//
//   node tools/make_worksheets.js --publish
// writes what is committed for printing from the repo or the site (needs Playwright): print/<code>.pdf for
// every sheet, print/level-N.pdf, the library page print/index.html, and README.md. Run it after
// tools/build_sheets.js whenever the characters or the page drawing change.
//
// Open the .html file in a browser and print (two-sided, scale 100%). Each file carries its own fonts.
// To change characters or wording, edit data/levels.json and run tools/build_sheets.js first.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
require(path.join(root, 'data', 'sheets.js'));
const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
const data = globalThis.HZ_SHEETS;

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i < 0 ? null : args[i + 1]; };
const flip = opt('flip') === 'short' ? 'short' : 'long';
const outDir = path.join(root, 'out');

const fontFace = (family, file, weight, range) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', file)).toString('base64')}) format("woff2");${range ? `unicode-range:${range};` : ''}}`;
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F';

function html(title, pages) {
  const fonts = fontFace('WenKai Sub', 'wenkai-subset.woff2', 'normal')
    + [400, 700].map(w => fontFace('Playpen Sans', `playpen-sans-latin-${w}.woff2`, w, LATIN) + fontFace('Playpen Sans', `playpen-sans-latin-ext-${w}.woff2`, w, LATIN_EXT)).join('');
  const sheets = pages.map((svg, i) => `<div class="print-sheet${flip === 'short' && i % 2 ? ' rot180' : ''}">${svg}</div>`).join('\n');
  return `<!doctype html>
<html lang="zh-Hans"><head><meta charset="utf-8"><title>${title}</title>
<style>${fonts}
@page{size:letter portrait;margin:0}
body{margin:0;background:#777}
.print-sheet{width:8.5in;height:11in;margin:12px auto;background:#fff;overflow:hidden}
.print-sheet svg{display:block;width:8.5in;height:11in}
@media print{body{background:#fff}.print-sheet{margin:0;break-after:page}.print-sheet:last-child{break-after:auto}.rot180 svg{transform:rotate(180deg)}}
</style></head><body>
${sheets}
</body></html>
`;
}

async function pdf(htmlFile) {
  let playwright;
  try { playwright = require('playwright'); } catch (e) { console.log('--pdf needs Playwright (npm install playwright). The .html file prints the same pages.'); return; }
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + htmlFile);
  await page.evaluate(() => document.fonts.ready);
  const file = htmlFile.replace(/\.html$/, '.pdf');
  await page.pdf({ path: file, preferCSSPageSize: true, printBackground: true });
  await browser.close();
  console.log('  ' + path.relative(root, file));
}

// ---------- publish: the PDFs and the pages that list them ----------
const SITE = 'https://shimmycane.github.io/Chinese-Character-Strokes/';
// Chrome stamps the time into each PDF; a fixed one keeps an unchanged sheet byte for byte the same
const undated = pdf => Buffer.from(pdf.toString('latin1').replace(/(\/(?:CreationDate|ModDate) \(D:)\d{14}/g, '$120260101000000'), 'latin1');

const SETS = [
  { set: 'graded', title: '中文小学', note: '200 characters a level, easiest first.' },
  { set: undefined, title: '小羊上山', note: 'Only level 5 is in book order so far; levels 1 to 4 keep the order of the 汉字数独 game (to do).' },
];
// each script has the same sets; simplified is the default
const SCRIPTS = [
  { script: 'simplified', title: '简体 · Simplified (default)' },
  { script: 'traditional', title: '繁體 · Traditional' },
];
const inSet = (levels, set) => levels.filter(l => l.level.set === set);
// traditional sheets are not stored as PDFs (see publish); the page prints them
const traditional = sheets => sheets.length && sheets[0].script === 'traditional';

// The print page: tabs for the stored sheets (js/library.js draws them) and the generator (js/generator.js).
// <base href="../"> so every path, here and in those scripts, is from the project folder.
function library(byScript) {
  const groups = JSON.parse(fs.readFileSync(path.join(root, 'data', 'groups.json'), 'utf8')).groups;
  const SHORT = { graded: id => '分级' + '一二三四五'[Number(String(id).slice(1)) - 1], school: id => '第' + '一二三四五'[id - 1] + '级' };
  const scripts = {};
  for (const { script } of SCRIPTS) {
    scripts[script] = byScript[script].map(({ level, sheets }) => {
      const set = level.set === 'graded' ? 'graded' : 'school';
      const trad = script === 'traditional';
      return {
        id: level.id, set, name: SHORT[set](level.id), count: [...level.chars].length,
        pdf: trad ? null : `print/level-${level.id}.pdf`,
        sheets: sheets.map((s, n) => ({
          n: n + 1, code: s.code, chars: s.chars.map(ch => (trad ? data.trad[ch].ch : ch)).join(''),
          print: trad ? `sheet.html?code=${s.code}&view=print` : `print/${s.code}.pdf`,
        })),
      };
    });
  }
  const chapters = Object.entries(JSON.parse(fs.readFileSync(path.join(root, 'data', 'chapter_chars.json'), 'utf8')).chapters).map(([dir, c]) => {
    const id = Number(dir.split('-')[1]);
    return {
      id, name: `第${id}章`, count: new Set(c.sheets.flat().join('')).size, pdf: `print/chapters/${dir}/chapter.pdf`,
      sheets: c.sheets.map((pair, n) => ({ n: n + 1, chars: pair.join(''), print: `print/chapters/${dir}/worksheet-${String(n + 1).padStart(2, '0')}.pdf` })),
    };
  });
  const catalogue = JSON.stringify({ scripts, groups, chapters }).replace(/</g, '\\u003c');
  return `<!doctype html>
<!-- Written by tools/make_worksheets.js --publish. -->
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<base href="../">
<link rel="stylesheet" href="css/sheet.css">
<link rel="stylesheet" href="css/library.css">
<title>Learning Chinese strokes as kangaroos · 打印练习纸</title>
</head>
<body>
<header class="top">
  <h1 class="title">Learning Chinese strokes as kangaroos <small>打印练习纸</small></h1>
  <nav class="nav">
    <a class="btn quiet" href="sheet.html">▶ 看笔顺</a>
    <a class="btn quiet" href="game.html">✏️ 描红游戏</a>
  </nav>
</header>
<main class="wrap">
  <div class="tabs" role="tablist">
    <button type="button" role="tab" id="tab-library">📚 现成练习纸</button>
    <button type="button" role="tab" id="tab-make">🛠️ 自己挑选</button>
  </div>

  <section id="library">
    <div class="filters">
      <div class="filter" id="scriptRow"><span>字体</span><div class="chips" id="scriptChips"></div></div>
      <div class="filter"><span>分类</span><div class="chips" id="setChips"></div></div>
      <div class="filter"><span>级别</span><div class="chips" id="levelChips"></div></div>
    </div>
    <div class="levelhead" id="levelHead"></div>
    <div class="tiles" id="tiles"></div>
    <p class="muted">打印：Letter 纸，双面（长边翻页），实际大小 100%。</p>
  </section>

  <section id="make" class="gen" hidden>
    <div class="panel">
      <h2>1 · 字体和选项</h2>
      <div class="opts">
        <label><input type="radio" name="script" value="simplified" checked> 简体</label>
        <label><input type="radio" name="script" value="traditional"> 繁體</label>
        <label><input type="checkbox" id="english"> 页底显示英文</label>
      </div>
    </div>
    <div class="panel">
      <h2>2 · 故事组（书）</h2>
      <p class="muted">页数按每组的字数和笔画而定。组的内容在 <a href="groups.html">分组页</a> 修改。</p>
      <div class="opts">
        <button class="btn quiet" id="all" type="button">全选</button>
        <button class="btn quiet" id="none" type="button">全不选</button>
        <span class="chips" id="levelBtns"></span>
      </div>
      <div class="sets" id="sets"></div>
    </div>
    <div class="sumbar">
      <div><p class="sum" id="sum"></p><p class="muted" id="status" aria-live="polite"></p></div>
      <button class="btn" id="print" type="button" disabled>🖨️ 打印所选</button>
    </div>
  </section>
</main>
<div id="printArea"></div>
<script>window.LIBRARY = ${catalogue};</script>
<script src="data/sheets.js"></script>
<script src="js/sheet-draw.js"></script>
<script src="js/generator.js"></script>
<script src="js/library.js"></script>
<script src="js/site.js"></script>
</body>
</html>
`;
}

function readme(byScript) {
  const table = (levels, set) => `| Level | Whole level | One sheet (2 pages) |\n|---|---|---|\n` + inSet(levels, set).map(({ level, sheets }) =>
    `| ${Draw.label(level.id)} · ${level.name} | ${traditional(sheets) ? 'from the page' : `[${sheets.length * 2} pages](print/level-${level.id}.pdf)`} | ${sheets.map((s, n) => traditional(sheets) ? `[${n + 1}](sheet.html?code=${s.code}&view=print)` : `[${n + 1}](print/${s.code}.pdf)`).join(' · ')} |`).join('\n');
  return `<!-- Written by tools/make_worksheets.js --publish. -->
# Chinese Character Strokes

- **Print the worksheets:** ${SITE}print/
- Home page (everything): ${SITE}
- The tracing game: ${SITE}game.html

Letter paper, two-sided (turn on the long edge), 100% or actual size.

${SCRIPTS.map(sc => `# ${sc.title}\n\n` + SETS.map(g => `## ${g.title}\n\n${g.note}\n\n${table(byScript[sc.script], g.set)}`).join('\n\n')).join('\n\n')}

Ying's template: five characters a side, stroke order above eight boxes; the first two boxes are faint to trace. How they are made: \`CLAUDE.md\`.
`;
}

async function publish() {
  const browser = await require('playwright').chromium.launch();
  const page = await browser.newPage();
  const dir = path.join(root, 'print');
  fs.mkdirSync(dir, { recursive: true });
  const written = new Set();
  const write = async (name, sheets) => {
    await page.setContent(html(name, Draw.pages(data, sheets)));
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
    fs.writeFileSync(path.join(dir, name + '.pdf'), undated(await page.pdf({ preferCSSPageSize: true, printBackground: true })));
    written.add(name + '.pdf');
  };
  const byScript = {};
  for (const { script } of SCRIPTS) {
    byScript[script] = data.levels.map(level => ({ level, sheets: Draw.sheetsOf(data, level.id, script) }));
    if (script === 'traditional') {   // printed from the page, not stored: only counted here
      byScript[script].forEach(({ level, sheets }) => console.log(`${script} level ${level.id}: ${sheets.length} sheets (from the page)`));
      continue;
    }
    for (const { level, sheets } of byScript[script]) {
      for (const s of sheets) await write(s.code, [s]);
      await write('level-' + level.id, sheets);
      console.log(`${script} level ${level.id}: ${sheets.length} sheets -> print/`);
    }
  }
  await browser.close();
  fs.readdirSync(dir).filter(f => f.endsWith('.pdf') && !written.has(f)).forEach(f => fs.unlinkSync(path.join(dir, f)));
  fs.writeFileSync(path.join(dir, 'index.html'), library(byScript));
  fs.writeFileSync(path.join(root, 'README.md'), readme(byScript));
}

async function main() {
  if (args.includes('--publish')) return publish();
  const jobs = [];
  if (opt('chars')) {
    const missing = [...opt('chars')].filter(c => !data.chars[c]);
    if (missing.length) console.log('Not in data/levels.json, left out: ' + missing.join(''));
    const sheets = Draw.customSheets(data, opt('chars'), opt('script') || 'simplified');
    if (!sheets.length) { console.log('Nothing to draw.'); process.exit(1); }
    jobs.push({ name: 'custom', sheets });
  } else {
    const wanted = opt('level') ? [/^\d+$/.test(opt('level')) ? Number(opt('level')) : opt('level')] : data.levels.map(l => l.id);
    for (const id of wanted) {
      if (!data.levels.some(l => l.id === id)) { console.log('No level ' + id); process.exit(1); }
      let sheets = Draw.sheetsOf(data, id, opt('script') || 'simplified'), name = 'level-' + id + (opt('script') === 'traditional' ? '-T' : '');
      if (opt('sheet')) {
        const n = Number(opt('sheet'));
        if (!sheets[n - 1]) { console.log(`Level ${id} has sheets 1 to ${sheets.length}`); process.exit(1); }
        sheets = [sheets[n - 1]]; name += '-sheet-' + n;
      }
      jobs.push({ name, sheets });
    }
  }
  fs.mkdirSync(outDir, { recursive: true });
  for (const job of jobs) {
    const file = path.join(outDir, job.name + '.html');
    fs.writeFileSync(file, html(job.name, Draw.pages(data, job.sheets)));
    console.log(`${job.name}: ${job.sheets.length} two-sided sheet(s) -> ${path.relative(root, file)}`);
    if (args.includes('--pdf')) await pdf(file);
  }
}

if (require.main === module) main();
module.exports = { html, undated };
