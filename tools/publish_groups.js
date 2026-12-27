// Makes the printable pages for each group in data/groups.json (needs Playwright, run by the lead):
//
//   node tools/publish_groups.js                 every group
//   node tools/publish_groups.js --only L1-1     one group (the index is not rewritten)
//
// Writes print/groups/<id>-kangaroo.pdf (template 1: Learning Kangaroo, HZDraw.customSheets, the same
// page and fonts as tools/make_worksheets.js) and print/groups/<id>-school.pdf (template 2: school practice,
// HZPractice.document(data, chars, {title, level}) from js/practice-draw.js, written as <id>-school.html
// next to its PDF). Also print/groups/index.html, listing the groups by level. PDFs carry a fixed date so an
// unchanged group stays byte for byte the same. PDFs and school HTML files of groups no longer listed are removed.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
require(path.join(root, 'data', 'sheets.js'));
const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
const data = globalThis.HZ_SHEETS;

const args = process.argv.slice(2);
const only = (() => { const i = args.indexOf('--only'); return i < 0 ? null : args[i + 1]; })();
const outDir = path.join(root, 'print', 'groups');
const groupsDoc = JSON.parse(fs.readFileSync(path.join(root, 'data', 'groups.json'), 'utf8'));
const groups = groupsDoc.groups.filter(g => !only || g.id === only);
if (only && !groups.length) { console.log('No group ' + only + ' in data/groups.json'); process.exit(1); }

// ---------- template 2 comes from the practice page's script (the other page, js/practice-draw.js) ----------
function practiceDocument() {
  const file = path.join(root, 'js', 'practice-draw.js');
  if (!fs.existsSync(file)) throw new Error('js/practice-draw.js is not there yet (template 2)');
  const mod = require(file);
  const P = mod && typeof mod.document === 'function' ? mod : mod && mod.HZPractice;
  if (!P || typeof P.document !== 'function') throw new Error('js/practice-draw.js does not export HZPractice.document(data, chars, opts)');
  return (chars, opts) => P.document(data, chars, opts);
}

// ---------- the Learning Kangaroo page HTML (as tools/make_worksheets.js: fonts inside, Letter portrait) ----------
const fontFace = (family, file, weight, range) =>
  `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'assets', 'fonts', file)).toString('base64')}) format("woff2");${range ? `unicode-range:${range};` : ''}}`;
const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F';
const LATIN_EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F';
function kangarooHtml(title, pages) {
  const fonts = fontFace('WenKai Sub', 'wenkai-subset.woff2', 'normal')
    + [400, 700].map(w => fontFace('Playpen Sans', `playpen-sans-latin-${w}.woff2`, w, LATIN) + fontFace('Playpen Sans', `playpen-sans-latin-ext-${w}.woff2`, w, LATIN_EXT)).join('');
  const sheets = pages.map(svg => `<div class="print-sheet">${svg}</div>`).join('\n');
  return `<!doctype html>
<html lang="zh-Hans"><head><meta charset="utf-8"><title>${title}</title>
<style>${fonts}
@page{size:letter portrait;margin:0}
body{margin:0;background:#777}
.print-sheet{width:8.5in;height:11in;margin:12px auto;background:#fff;overflow:hidden}
.print-sheet svg{display:block;width:8.5in;height:11in}
@media print{body{background:#fff}.print-sheet{margin:0;break-after:page}.print-sheet:last-child{break-after:auto}}
</style></head><body>
${sheets}
</body></html>
`;
}

// Chrome stamps the time into each PDF; a fixed one keeps an unchanged group byte for byte the same
const undated = pdf => Buffer.from(pdf.toString('latin1').replace(/(\/(?:CreationDate|ModDate) \(D:)\d{14}/g, '$120260101000000'), 'latin1');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

async function printPdf(page, file) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
  fs.writeFileSync(file, undated(await page.pdf({ preferCSSPageSize: true, printBackground: true })));
}

// ---------- the index page: groups by level, each with its two PDFs ----------
// printing a whole level, or everything, is drawn by print.html (A) and practice.html (B) from the characters
const printButtons = (list, label) => {
  const chars = encodeURIComponent(list.map(g => g.chars).join(''));
  return `<a class="btn" href="../../print.html?chars=${chars}">🖨️ ${label} · A</a><a class="btn" href="../../practice.html?chars=${chars}&amp;title=${encodeURIComponent('汉字练习')}">🖨️ ${label} · B</a>`;
};
function indexHtml(done) {
  const levels = data.levels.filter(l => typeof l.id === 'number');
  const sections = levels.map(level => {
    const mine = done.filter(g => g.level === String(level.id));
    if (!mine.length) return '';
    return `<details class="panel lib" open>
<summary>${esc(level.name)} <small>${[...level.chars].length} 字 · ${mine.length} 组</small></summary>
<div class="row">${printButtons(mine, '整级打印')}</div>
<ul>
${mine.map(g => `<li><b>${esc(g.name)}</b><span>${esc(g.chars)}</span><small class="muted">${[...g.chars].length} 字</small><a class="btn quiet" href="${g.id}-kangaroo.pdf">🖨️ 学习袋鼠</a><a class="btn quiet" href="${g.id}-school.pdf">🖨️ 学校练习</a></li>`).join('\n')}
</ul>
</details>`;
  }).join('\n');
  return `<!doctype html>
<!-- Written by tools/publish_groups.js. -->
<html lang="zh-Hans">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="stylesheet" href="../../css/sheet.css">
<title>Learning Chinese strokes as kangaroos · 会写字 · 分组打印</title>
</head>
<body>
<header class="top">
  <h1 class="title">Learning Chinese strokes as kangaroos <small>会写字 · 分组打印</small></h1>
  <div class="row"><a class="btn quiet" href="../../groups.html">分组</a><a class="btn quiet" href="../index.html">全部练习纸</a></div>
</header>
<main class="wrap">
<p class="muted">Letter paper, two-sided (turn on the long edge), 100% or actual size. 袋鼠版式 is the first layout; 学校练习 is the school practice layout.</p>
<div class="row">${printButtons(done, '全部打印')}</div>
${sections}
</main>
<script src="../../js/site.js"></script>
</body>
</html>
`;
}

async function main() {
  // --index: rewrite only the listing page, from data/groups.json, without making any PDF
  if (args.includes('--index')) { fs.writeFileSync(path.join(outDir, 'index.html'), indexHtml(groups)); return console.log('print/groups/index.html'); }
  const { chromium } = require('playwright');
  const school = practiceDocument();
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const written = new Set(), done = [];

  for (const g of groups) {
    const missing = [...new Set([...g.chars].filter(c => !data.chars[c]))];
    if (missing.length) console.log(`${g.id}: no stroke data for ${missing.join('')}, left out`);
    const chars = [...g.chars].filter(c => data.chars[c]).join('');
    if (!chars) { console.log(`${g.id}: no characters to print, skipped`); continue; }

    // template 1
    const sheets = Draw.customSheets(data, chars, undefined, g.id);   // the group's own code, not HZX
    const pages = Draw.pages(data, sheets);
    await page.setContent(kangarooHtml(g.name, pages));
    const kangaroo = `${g.id}-kangaroo.pdf`;
    await printPdf(page, path.join(outDir, kangaroo));
    written.add(kangaroo);

    // template 2: the school practice HTML, written next to its PDF, then printed
    // the page refers to its assets from the repo root; from print/groups/ the same files are further up
    const htmlFile = path.join(outDir, `${g.id}-school.html`), toRoot = path.relative(outDir, root).split(path.sep).join('/');
    const schoolHtml = school(chars, { title: g.name, level: Number(g.level) }).split('url("assets/').join(`url("${toRoot}/assets/`);
    fs.writeFileSync(htmlFile, schoolHtml.replace('</body>', `<script src="${toRoot}/js/site.js"></script></body>`));
    await page.goto('file://' + htmlFile);
    const schoolPdf = `${g.id}-school.pdf`;
    await printPdf(page, path.join(outDir, schoolPdf));
    written.add(`${g.id}-school.html`);
    written.add(schoolPdf);

    done.push(g);
    console.log(`${g.id}: ${sheets.length} sheet(s), ${pages.length} pages -> print/groups/${kangaroo} and ${schoolPdf}`);
  }
  await browser.close();

  if (only) { console.log('--only: index.html and stale files left as they are.'); return; }
  fs.readdirSync(outDir).filter(f => (f.endsWith('.pdf') || /-school\.html$/.test(f)) && !written.has(f))
    .forEach(f => { fs.unlinkSync(path.join(outDir, f)); console.log('removed stale ' + f); });
  fs.writeFileSync(path.join(outDir, 'index.html'), indexHtml(done));
  console.log(`index: ${done.length} groups -> print/groups/index.html`);
}

main().catch(e => { console.log(e.message); process.exit(1); });
