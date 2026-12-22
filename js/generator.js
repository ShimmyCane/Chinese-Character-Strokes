// The worksheet generator: pick story sets (the book groups from data/groups.json, or this browser's copy
// from the groups page), a layout (A or B), a script and options; see the pages; print them.
// Each set starts its own pages. A set's pages follow its characters: A is two pages a sheet, B is one page per five characters.
(function () {
  'use strict';
  const data = globalThis.HZ_SHEETS, Draw = globalThis.HZDraw, Practice = globalThis.HZPractice;
  const $ = id => document.getElementById(id);
  const S = { groups: [], pick: new Set() };
  const status = (msg, bad) => { $('status').textContent = msg; $('status').style.color = bad ? '#c0452f' : ''; };

  // the characters of a set, in order, unique, and the ones with stroke data
  const charsOf = g => [...new Set([...g.chars].filter(ch => /[\u3400-\u4dbf\u4e00-\u9fff]/.test(ch)))];
  // the simplified keys of a set's characters that have data (the traditional forms are keyed the same way)
  const usable = g => charsOf(g).filter(ch => data.chars[ch]);
  // the character as printed: simplified, or the traditional form
  const fmt = () => document.querySelector('input[name=fmt]:checked').value;
  const script = () => document.querySelector('input[name=script]:checked').value;
  // the traditional forms are stored under their simplified key; keyed by the traditional character for B
  const dataFor = sc => (sc === 'traditional' && data.trad
    ? { ...data, chars: Object.fromEntries(Object.values(data.trad).map(r => [r.ch, r])) } : data);
  const glyph = (ch, sc) => (sc === 'traditional' && data.trad[ch] ? data.trad[ch].ch : ch);

  // A: sheets for one set, coded by the set (so each set's sheets are its own)
  function sheetsA(g, sc) {
    const base = Draw.customSheets(data, usable(g), sc);   // the script's view is applied inside the drawing
    return base.map((s, i) => ({ ...s, code: `${g.id}-${String(i + 1).padStart(2, '0')}` }));
  }
  // pages for a set: A pages from its sheets, B pages from the school document
  function pageCount(g) {
    const sc = script();
    if (fmt() === 'A') return sheetsA(g, sc).length * 2;
    return Math.ceil(usable(g).length / Practice.PER_PAGE);
  }

  function renderSets() {
    $('sets').innerHTML = S.groups.map(g => {
      const n = usable(g).length, p = pageCount(g);
      return `<label class="set"><input type="checkbox" value="${g.id}"${S.pick.has(g.id) ? ' checked' : ''}>` +
        `<span><b>${g.name}</b><small>${n} 字 · ${p} 页</small></span></label>`;
    }).join('');
    const lv = [...new Set(S.groups.map(g => g.level))];
    $('levelBtns').innerHTML = lv.map(l => `<button class="btn quiet" type="button" data-level="${l}">第${l}级</button>`).join(' ');
    summary();
  }
  function summary() {
    const picked = S.groups.filter(g => S.pick.has(g.id));
    const pages = picked.reduce((sum, g) => sum + pageCount(g), 0);
    $('sum').textContent = picked.length
      ? `已选 ${picked.length} 组 · 共 ${pages} 页${fmt() === 'A' ? '（每张正反两页）' : '（每页一张，单面打印）'}`
      : '还没有选组。';
    $('print').disabled = !picked.length;
  }

  // the pages for the chosen sets
  function build() {
    const sc = script(), english = $('english').checked;
    Draw.options.english = english;
    Draw.options.ghost = $('ghost').checked && fmt() === 'A';
    const picked = S.groups.filter(g => S.pick.has(g.id));
    if (fmt() === 'A') {
      const svgs = picked.flatMap(g => Draw.pages(dataFor(sc), sheetsA(g, sc)));
      return svgs.map(svg => `<div class="print-sheet">${svg}</div>`).join('');
    }
    // B: one school document a set; its sheets go on one after another
    const sheets = picked.map(g => {
      const chars = usable(g).map(ch => glyph(ch, sc));
      const html = Practice.document(dataFor(sc), chars, { title: g.name, level: `第${g.level}级`, english });
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return { css: doc.querySelector('style').textContent, pages: [...doc.querySelectorAll('.sheet')].map(x => x.outerHTML).join('') };
    });
    if (sheets.length && !$('bcss')) {
      const st = document.createElement('style'); st.id = 'bcss'; st.textContent = sheets[0].css; document.head.appendChild(st);
    }
    return sheets.map(s => s.pages).join('');
  }

  function print() {
    const html = build();
    if (!html) { status('没有可打印的页。', true); return; }
    $('printArea').innerHTML = html;
    $('printArea').style.display = 'block';
    const done = () => { $('printArea').style.display = 'none'; };
    window.addEventListener('afterprint', done, { once: true });
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    fonts.then(() => setTimeout(() => window.print(), 150));
  }

  // wiring
  document.addEventListener('change', e => {
    if (e.target.closest('#sets')) {
      const id = e.target.value; e.target.checked ? S.pick.add(id) : S.pick.delete(id);
    }
    if (e.target.name === 'fmt' || e.target.name === 'script') renderSets();
    summary();
  });
  $('all').addEventListener('click', () => { S.groups.forEach(g => S.pick.add(g.id)); renderSets(); });
  $('none').addEventListener('click', () => { S.pick.clear(); renderSets(); });
  $('levelBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-level]'); if (!b) return;
    S.groups.filter(g => g.level === b.dataset.level).forEach(g => S.pick.add(g.id)); renderSets();
  });
  $('print').addEventListener('click', print);
  ['english', 'ghost'].forEach(id => $(id).addEventListener('change', summary));

  // the sets: this browser's copy from the groups page, else data/groups.json
  async function load() {
    try {
      const saved = JSON.parse(localStorage.getItem('zhbh.groups'));
      if (saved && Array.isArray(saved.groups)) { S.groups = saved.groups; return; }
    } catch (e) { /* nothing saved */ }
    const res = await fetch('data/groups.json', { cache: 'no-store' });
    S.groups = (await res.json()).groups;
  }
  load().then(() => {
    S.groups.forEach(g => S.pick.add(g.id));   // all picked to start; the user unticks
    renderSets();
    status('');
  }).catch(() => status('没有读到分组数据（data/groups.json）。', true));
})();
