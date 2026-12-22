// Makes the print-ready worksheets: two-sided Letter portrait, eight boxes across (see js/sheet-draw.js).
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
  { set: 'graded', title: 'Graded levels', note: '200 characters a level, easiest first.' },
  { set: undefined, title: 'School levels', note: 'The order of the 汉字数独 game (the school list).' },
];
// each script has the same sets; simplified is the default
const SCRIPTS = [
  { script: 'simplified', title: '简体 · Simplified (default)' },
  { script: 'traditional', title: '繁體 · Traditional' },
];
const inSet = (levels, set) => levels.filter(l => l.level.set === set);
// traditional sheets are not stored as PDFs (see publish); the page prints them
const traditional = sheets => sheets.length && sheets[0].script === 'traditional';

function library(byScript) {
  const one = ({ level, sheets }, open) => `<details class="panel lib"${open ? ' open' : ''}>
<summary>${Draw.label(level.id)} · ${level.name} <small>${[...level.chars].length} characters · ${sheets.length} two-sided sheets</small></summary>
${traditional(sheets) ? '<p class="muted">Traditional sheets print from the page: open one and press 🖨️ (they are not stored as PDFs, to keep the repository small).</p>' : `<p><a class="btn" href="level-${level.id}.pdf">🖨️ Print the whole level (${sheets.length * 2} pages)</a></p>`}
<ul>
${sheets.map((s, n) => `<li><b>Sheet ${n + 1}</b><span>${s.chars.join('')}</span>${traditional(sheets) ? `<a class="btn quiet" href="../sheet.html?code=${s.code}&view=print">🖨️ Open to print</a>` : `<a class="btn quiet" href="${s.code}.pdf">🖨️ Open to print</a>`}<a class="btn quiet" href="../sheet.html?code=${s.code}">▶ 笔顺</a></li>`).join('\n')}
</ul>
</details>`;
  const list = SCRIPTS.map((sc, si) => `<h2>${sc.title}</h2>\n` + SETS.map((g, k) => `<h3>${g.title}</h3>\n<p class="muted">${g.note}</p>\n`
    + inSet(byScript[sc.script], g.set).map((l, i) => one(l, !si && !k && !i)).join('\n')).join('\n')).join('\n');
  return `<!doctype html>
<!-- Written by tools/make_worksheets.js --publish. -->
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="../css/sheet.css">
<title>Learning Chinese strokes as kangaroos · 会写字 · Print</title>
</head>
<body>
<header class="top">
  <h1 class="title">Learning Chinese strokes as kangaroos <small>会写字 · worksheets to print</small></h1>
  <a class="btn quiet" href="../index.html">✏️ 描红游戏</a>
</header>
<main class="wrap">
<p class="muted">Open a sheet and print it: Letter paper, two-sided (turn on the long edge), 100% or actual size.</p>
${list}
</main>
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
- The tracing game: ${SITE}

Letter paper, two-sided (turn on the long edge), 100% or actual size.

${SCRIPTS.map(sc => `# ${sc.title}\n\n` + SETS.map(g => `## ${g.title}\n\n${g.note}\n\n${table(byScript[sc.script], g.set)}`).join('\n\n')).join('\n\n')}

Each box adds one stroke; the empty boxes after it are for writing alone. How they are made: \`CLAUDE.md\`.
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

main();
