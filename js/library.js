// The print page (print/index.html, written by tools/make_worksheets.js --publish): two tabs.
//   现成练习纸: the stored PDFs, picked by script, collection and level, shown as tiles.
//   自己挑选:   the generator (js/generator.js).
// The catalogue of sheets is embedded in the page as window.LIBRARY. The page has <base href="../">,
// so every path here is from the project folder.
(function () {
  'use strict';
  const lib = window.LIBRARY, $ = id => document.getElementById(id);
  const get = (k, d) => { try { const v = localStorage.getItem('zhbh.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem('zhbh.' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const SETS = [['school', '小羊上山'], ['graded', '中文小学'], ['chapters', '插队落户']];
  const S = { script: get('script', 'simplified'), set: get('libSet', 'school'), level: get('libLevel', {}) };
  if (!SETS.some(s => s[0] === S.set)) S.set = 'school';
  if (S.script !== 'traditional') S.script = 'simplified';

  // the levels of the chosen collection; 插队落户 is in chapters, stored once, in simplified
  const levels = () => (S.set === 'chapters' ? lib.chapters : lib.scripts[S.script].filter(l => l.set === S.set));

  const chips = (host, items, current, attr) => {
    $(host).innerHTML = items.map(([id, name]) => `<button type="button" class="chip${String(id) === String(current) ? ' on' : ''}" data-${attr}="${esc(id)}" aria-pressed="${String(id) === String(current)}">${esc(name)}</button>`).join('');
  };

  function sheetTile(s) {
    return `<article class="tile"><h3>第 ${s.n} 张</h3><p class="han">${esc(s.chars)}</p>` +
      `<div class="acts"><a class="btn" href="${esc(s.print)}" target="_blank" rel="noopener">🖨️ 打印</a>` +
      (S.set === 'chapters' ? '' : `<a class="btn quiet" href="sheet.html?code=${esc(s.code)}">▶ 笔顺</a>`) + `</div></article>`;
  }

  // print a whole level or the whole collection from the page: the sheets are drawn here, then the browser prints
  let shown = null;
  function printFromPage(all) {
    const Draw = window.HZDraw, data = window.HZ_SHEETS, levelsToPrint = all ? shown.list : [shown.level];
    const sheets = levelsToPrint.flatMap(l => Draw.sheetsOf(data, l.id, S.script));
    $('printArea').innerHTML = Draw.pages(data, sheets).map(svg => `<div class="print-sheet">${svg}</div>`).join('');
    document.body.classList.add('sheets');
    setTimeout(() => window.print(), 150);
  }

  function render() {
    const list = levels();
    const key = S.set;
    const level = list.find(l => String(l.id) === String(S.level[key])) || list[0];
    chips('scriptChips', [['simplified', '简体'], ['traditional', '繁體']], S.script, 'script');
    chips('setChips', SETS, S.set, 'set');
    chips('levelChips', list.map(l => [l.id, l.name]), level.id, 'level');
    const chapters = S.set === 'chapters';
    $('scriptRow').hidden = chapters;
    const pages = n => n * 2;
    const total = list.reduce((n, l) => n + pages(l.sheets.length), 0);
    // of 小羊上山, only level 5 follows the books so far
    const pending = S.set === 'school' && String(level.id) !== '5' ? '<p class="muted">顺序还没对好，待补</p>' : '';
    const wholeLevel = level.pdf ? `<a class="btn" href="${esc(level.pdf)}" target="_blank" rel="noopener">🖨️ 整级打印（${pages(level.sheets.length)} 页）</a>`
      : `<button type="button" class="btn" data-print="level">🖨️ 整级打印（${pages(level.sheets.length)} 页）</button>`;
    const wholeSet = chapters ? `<a class="btn quiet" href="print/chapters/all.pdf" target="_blank" rel="noopener">🖨️ 全部打印（${total} 页）</a>`
      : `<button type="button" class="btn quiet" data-print="all">🖨️ 全部打印（${total} 页）</button>`;
    $('levelHead').innerHTML = `<div><h2>${esc(level.name)}</h2><p class="muted">${level.count} 个字 · ${level.sheets.length} 张（双面）</p>${pending}</div>` +
      `<div class="acts">${wholeLevel}${wholeSet}</div>`;
    shown = { list, level };
    $('tiles').innerHTML = level.sheets.map(sheetTile).join('');
  }

  $('library').addEventListener('click', e => {
    const p = e.target.closest('[data-print]'); if (p) { printFromPage(p.dataset.print === 'all'); return; }
    const b = e.target.closest('button.chip'); if (!b) return;
    if (b.dataset.script) { S.script = b.dataset.script; set('script', S.script); }
    if (b.dataset.set) { S.set = b.dataset.set; set('libSet', S.set); }
    if (b.dataset.level) { S.level[S.set] = b.dataset.level; set('libLevel', S.level); }
    render();
  });

  // tabs; #make opens the generator
  function tab(name) {
    ['library', 'make'].forEach(t => {
      $(t).hidden = t !== name;
      $('tab-' + t).classList.toggle('on', t === name);
      $('tab-' + t).setAttribute('aria-selected', String(t === name));
    });
  }
  ['library', 'make'].forEach(t => $('tab-' + t).addEventListener('click', () => {
    tab(t);
    try { history.replaceState(null, '', location.pathname + (t === 'make' ? '#make' : '')); } catch (e) { /* opened from a file */ }
  }));
  window.addEventListener('hashchange', () => tab(location.hash === '#make' ? 'make' : 'library'));
  tab(location.hash === '#make' ? 'make' : 'library');
  render();
})();
