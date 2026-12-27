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

  const SETS = [['school', '学校分级'], ['graded', '由易到难'], ['groups', '故事组（书）']];
  const S = { script: get('script', 'simplified'), set: get('libSet', 'school'), level: get('libLevel', {}) };
  if (!SETS.some(s => s[0] === S.set)) S.set = 'school';
  if (S.script !== 'traditional') S.script = 'simplified';

  // the levels of the chosen collection; groups are filed under their school level
  function levels() {
    if (S.set === 'groups') {
      const ids = [...new Set(lib.groups.map(g => g.level))];
      return ids.map(id => ({ id, name: `第${id}级`, groups: lib.groups.filter(g => g.level === id) }));
    }
    return lib.scripts[S.script].filter(l => l.set === S.set);
  }

  const chips = (host, items, current, attr) => {
    $(host).innerHTML = items.map(([id, name]) => `<button type="button" class="chip${String(id) === String(current) ? ' on' : ''}" data-${attr}="${esc(id)}" aria-pressed="${String(id) === String(current)}">${esc(name)}</button>`).join('');
  };

  function sheetTile(s) {
    return `<article class="tile"><h3>第 ${s.n} 张</h3><p class="han">${esc(s.chars)}</p>` +
      `<div class="acts"><a class="btn" href="${esc(s.print)}" target="_blank" rel="noopener">🖨️ 打印</a>` +
      `<a class="btn quiet" href="sheet.html?code=${esc(s.code)}">▶ 笔顺</a></div></article>`;
  }
  function groupTile(g) {
    return `<article class="tile"><h3>${esc(g.name)}</h3><p class="han">${esc(g.chars)}</p>` +
      `<div class="acts"><a class="btn" href="print/groups/${esc(g.id)}-kangaroo.pdf" target="_blank" rel="noopener">A 简单版</a>` +
      `<a class="btn quiet" href="print/groups/${esc(g.id)}-school.pdf" target="_blank" rel="noopener">B 学校版</a></div></article>`;
  }

  // print a whole level or the whole collection from the page: the sheets are drawn here, then the browser prints
  let shown = null;
  function printFromPage(all) {
    const Draw = window.HZDraw, data = window.HZ_SHEETS, levelsToPrint = all ? shown.list : [shown.level];
    const sheets = S.set === 'groups'
      ? levelsToPrint.flatMap(l => l.groups.flatMap(g => Draw.customSheets(data, g.chars, 'simplified', g.id)))
      : levelsToPrint.flatMap(l => Draw.sheetsOf(data, l.id, S.script));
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
    // the story groups are stored once, in simplified
    $('scriptRow').hidden = S.set === 'groups';
    const groups = S.set === 'groups';
    $('levelHead').innerHTML = groups
      ? `<div><h2>${esc(level.name)}</h2><p class="muted">${level.groups.length} 组 · 简体（繁體请用「自己挑选」）</p></div>`
      : `<div><h2>${esc(level.name)}</h2><p class="muted">${level.count} 个字 · ${level.sheets.length} 张（双面）</p></div>` +
        '<div class="acts">' + (level.pdf ? `<a class="btn" href="${esc(level.pdf)}" target="_blank" rel="noopener">🖨️ 整级打印（${level.sheets.length * 2} 页）</a>`
        : `<button type="button" class="btn" data-print="level">🖨️ 整级打印（${level.sheets.length * 2} 页）</button>`) +
        `<button type="button" class="btn quiet" data-print="all">🖨️ 全部打印（${list.reduce((n, l) => n + l.sheets.length * 2, 0)} 页）</button></div>`;
    if (groups) $('levelHead').innerHTML += '<div class="acts"><button type="button" class="btn" data-print="level">🖨️ 整级打印</button><button type="button" class="btn quiet" data-print="all">🖨️ 全部打印</button></div>';
    shown = { list, level };
    $('tiles').innerHTML = groups ? level.groups.map(groupTile).join('') : level.sheets.map(sheetTile).join('');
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
