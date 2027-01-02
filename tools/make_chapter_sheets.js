// The chapter worksheets: ten two-sided template A sheets a chapter, from data/chapter_chars.json.
//   node tools/make_chapter_sheets.js      (needs Playwright)
// writes print/chapters/reference-N/worksheet-KK.pdf, reference-N/chapter.pdf, all.pdf and index.html.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const out = path.join(root, 'print', 'chapters');
const { html, undated } = require('./make_worksheets.js');   // loads data/sheets.js too
const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
const data = globalThis.HZ_SHEETS;
const chapters = JSON.parse(fs.readFileSync(path.join(root, 'data', 'chapter_chars.json'), 'utf8')).chapters;
const pad = n => String(n).padStart(2, '0');

function sheet(number, k, [front, back]) {
  const pages = [front, back].map(chars => {
    const laid = Draw.paginate(data, [...chars]);
    if (laid.length !== 1) throw new Error(`chapter ${number} sheet ${k}: ${chars} does not fit one side`);
    return laid[0];
  });
  return { code: `CH${number}-${pad(k)}`, title: `插队落户 · 第${number}章 第${k}张 · 简体`, chars: [...front + back], pages, script: 'simplified' };
}

async function main() {
  const fails = require('./test_chapters.js').checkData();
  if (fails.length) { fails.forEach(f => console.log('FAIL', f)); process.exit(1); }
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const sections = [], whole = [];
  // one document per PDF, so each file carries the fonts once
  const print = async (file, title, sheets) => {
    await page.setContent(html(title, Draw.pages(data, sheets)));
    await page.evaluate(() => Promise.all([...document.fonts].map(f => f.load())));
    fs.writeFileSync(file, undated(await page.pdf({ preferCSSPageSize: true, printBackground: true })));
  };
  let sheetCount = 0;
  for (const [name, chapter] of Object.entries(chapters)) {
    const number = Number(name.split('-')[1]), dir = path.join(out, name), files = [], tiles = [];
    for (const [i, pair] of chapter.sheets.entries()) {
      const k = i + 1, file = path.join(dir, `worksheet-${pad(k)}.pdf`);
      await print(file, `CH${number}-${pad(k)}`, [sheet(number, k, pair)]);
      files.push(file);
      tiles.push(`<div class="tile"><h3>第 ${k} 张</h3><p class="han"><span>${pair[0]}</span><span>${pair[1]}</span></p><a class="btn" href="${name}/worksheet-${pad(k)}.pdf" target="_blank" rel="noopener">🖨️ 打印</a></div>`);
    }
    const mine = chapter.sheets.map((pair, i) => sheet(number, i + 1, pair));
    await print(path.join(dir, 'chapter.pdf'), `CH${number}`, mine);
    whole.push(...mine);
    sheetCount += files.length;
    sections.push(`<section class="card"><h2>第 ${number} 章</h2><p>${files.length} 张（双面）· 每张 8 字</p>
<p><a class="btn main" href="${name}/chapter.pdf" target="_blank" rel="noopener">🖨️ 整章打印（${files.length * 2} 页）</a></p>
<div class="grid">${tiles.join('')}</div></section>`);
    console.log(`chapter ${number}: ${files.length} two-sided sheets`);
  }
  await print(path.join(out, 'all.pdf'), 'CH', whole);
  await browser.close();
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html>
<!-- Written by tools/make_chapter_sheets.js. -->
<html lang="zh-Hant"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>插隊落戶 · 練習紙</title>
<style>
body{margin:0;font-family:"PingFang TC","Noto Sans TC",system-ui,sans-serif;background:#fbf7ef;color:#22262b}
header{padding:16px 20px 4px;max-width:760px;margin:0 auto} h1{font-size:24px;margin:0 0 4px} header p{margin:4px 0;color:#5a5f66}
main{padding:10px 20px 40px;display:grid;gap:14px;max-width:760px;margin:0 auto}
.card{background:#fffdf7;border:2.5px solid #22262b;border-radius:14px;padding:12px 14px;box-shadow:0 3px 0 #22262b}
h2{font-size:20px;margin:0} h3{font-size:15px;margin:0} .card p{margin:4px 0 8px}
.grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(130px,1fr))}
.tile{display:flex;flex-direction:column;gap:6px;border:2px solid #22262b;border-radius:12px;background:#fff;padding:8px 10px}
.tile .han{display:flex;flex-direction:column;margin:0;font-size:19px;letter-spacing:2px}
a.btn{display:inline-flex;justify-content:center;align-items:center;min-height:44px;padding:4px 14px;border:2px solid #22262b;border-radius:12px;background:#ffd9c2;color:#22262b;text-decoration:none;box-shadow:0 3px 0 #22262b}
a.btn.main{background:#ffe29a;font-weight:700}
</style></head><body>
<header>
  <a href="../templates/index.html" style="display:inline-block;min-height:44px;line-height:44px">← 回到模板樣張</a>
  <h1>插隊落戶</h1>
  <p>${sheetCount} 張（雙面，長邊翻頁）· 模板 Ying</p>
  <p><a class="btn main" href="all.pdf" target="_blank" rel="noopener">🖨️ 全部打印（${sheetCount * 2} 頁）</a></p>
</header>
<main class="chapters">
${sections.join('\n')}
</main>
<script src="../../js/site.js"></script>
</body></html>
`);
}
main();
