// Makes the print-ready worksheets: two-sided Letter portrait, eight boxes across (see js/sheet-draw.js).
//
//   node tools/make_worksheets.js                    every level      -> out/level-1.html, out/level-2.html
//   node tools/make_worksheets.js --level 1          one level
//   node tools/make_worksheets.js --level 1 --sheet 2                 one sheet (2 pages)
//   node tools/make_worksheets.js --chars 两个大人   your own pick (any characters in data/levels.json)
//   --flip short   if your printer turns the page on the short edge (the backs are turned upside down)
//   --pdf          also write a PDF (needs Playwright: npm install playwright)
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

async function main() {
  const jobs = [];
  if (opt('chars')) {
    const missing = [...opt('chars')].filter(c => !data.chars[c]);
    if (missing.length) console.log('Not in data/levels.json, left out: ' + missing.join(''));
    const sheets = Draw.customSheets(data, opt('chars'));
    if (!sheets.length) { console.log('Nothing to draw.'); process.exit(1); }
    jobs.push({ name: 'custom', sheets });
  } else {
    const wanted = opt('level') ? [Number(opt('level'))] : data.levels.map(l => l.id);
    for (const id of wanted) {
      if (!data.levels.some(l => l.id === id)) { console.log('No level ' + id); process.exit(1); }
      let sheets = Draw.sheetsOf(data, id), name = 'level-' + id;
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
