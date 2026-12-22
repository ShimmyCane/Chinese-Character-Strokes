// groups.html: the school characters (levels 1 to 5) in groups, by hand. Pick groups, then print them.
// Data: data/groups.json, or this browser's copy (localStorage 'zhbh.groups'). The levels: data/sheets.js.
// Every character of a level must sit in exactly one group; a red message names any that do not.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const KEY = 'zhbh.groups', PICK_KEY = 'zhbh.groupsPick';
  const levels = (window.HZ_SHEETS ? HZ_SHEETS.levels : []).filter(l => typeof l.id === 'number' && l.id >= 1 && l.id <= 5);
  const S = { about: '', groups: [], pick: new Set() };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const clean = s => [...String(s || '')].filter(c => !/[\s,，、]/.test(c)).join('');   // spaces and commas do not count
  const chars = g => [...g.chars];
  const levelOf = g => levels.find(l => String(l.id) === g.level);
  const find = id => S.groups.find(g => g.id === id);
  const fail = (msg, err) => { $('errors').hidden = false; $('errors').textContent += msg + (err ? ': ' + (err.message || err) : '') + '\n'; };

  // ---------- storage ----------
  const payload = () => ({ about: S.about, groups: S.groups.map(({ id, level, name, chars }) => ({ id, level, name, chars })) });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(payload())); } catch (e) { fail('这个浏览器不让储存修改', e); } }
  function savePick() { try { localStorage.setItem(PICK_KEY, JSON.stringify([...S.pick])); } catch (e) { /* storage blocked */ } }
  function normalize(obj) {
    return {
      about: String(obj.about || ''),
      groups: (obj.groups || []).map(g => ({ id: String(g.id), level: String(g.level), name: String(g.name || ''), chars: clean(g.chars) })),
    };
  }
  async function load() {
    try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved && Array.isArray(saved.groups)) return normalize(saved); } catch (e) { /* nothing saved */ }
    try {
      const res = await fetch('data/groups.json', { cache: 'no-store' });
      if (res.ok) return normalize(await res.json());
      throw new Error('data/groups.json ' + res.status);
    } catch (e) {   // opened as a file: the same groups as a script (data/groups.js)
      if (window.HZ_GROUPS) return normalize({ groups: window.HZ_GROUPS });
      throw e;
    }
  }

  // ---------- checks: each character of a level exactly once ----------
  function check(level) {
    const want = [...level.chars], wanted = new Set(want), count = new Map();
    S.groups.filter(g => g.level === String(level.id)).forEach(g => chars(g).forEach(c => count.set(c, (count.get(c) || 0) + 1)));
    const missing = want.filter(c => !count.has(c));
    const repeated = want.filter(c => count.get(c) > 1);
    const extra = [...count.keys()].filter(c => !wanted.has(c));
    const msgs = [];
    if (missing.length) msgs.push(`缺字（还没有分到任何一组）：${missing.join('、')}`);
    if (repeated.length) msgs.push(`重复（同一个字出现了不止一次）：${repeated.join('、')}`);
    if (extra.length) msgs.push(`不属于${level.name}：${extra.join('、')}`);
    return msgs;
  }
  function refresh() {
    let problems = 0;
    levels.forEach(lv => {
      const msgs = check(lv), box = document.querySelector(`.lv[data-level="${lv.id}"] .errors`);
      problems += msgs.length;
      if (box) { box.hidden = !msgs.length; box.textContent = msgs.join('\n'); }
    });
    const list = ordered(), n = list.reduce((a, g) => a + chars(g).length, 0);
    $('print1').disabled = !list.length;
    $('print2').disabled = !list.length;
    $('status').textContent = `共 ${S.groups.length} 组 · 已选 ${list.length} 组（${n} 字）· `
      + (problems ? `有 ${problems} 处要改（红字）` : '每一级的字都正好分好了');
  }

  // ---------- drawing (structure changes only; typing updates in place) ----------
  function row(g) {
    return `<div class="grp" data-id="${esc(g.id)}">
  <label class="pick"><input type="checkbox" data-pick="${esc(g.id)}"${S.pick.has(g.id) ? ' checked' : ''}> 选</label>
  <input class="name" data-name="${esc(g.id)}" value="${esc(g.name)}" aria-label="组名">
  <input class="chars" data-chars="${esc(g.id)}" value="${esc(g.chars)}" aria-label="这一组的字">
  <span class="cnt">${chars(g).length} 字</span>
  <button class="btn quiet" type="button" data-rm="${esc(g.id)}">删除</button>
</div>`;
  }
  function render() {
    $('levels').innerHTML = levels.map(lv => {
      const groups = S.groups.filter(g => g.level === String(lv.id));
      return `<section class="panel lv" data-level="${lv.id}">
  <h3>${esc(lv.name)} <small class="muted">${[...lv.chars].length} 字 · ${groups.length} 组</small></h3>
  <div class="errors" hidden></div>
  <div class="grp-list">${groups.map(row).join('')}</div>
  <div class="row"><button class="btn quiet" type="button" data-add="${lv.id}">＋ 添加一组</button></div>
</section>`;
    }).join('');
    refresh();
  }

  // ---------- the groups, in the order they show on the page ----------
  const ordered = () => levels.flatMap(lv => S.groups.filter(g => g.level === String(lv.id) && S.pick.has(g.id)));
  function printUrl(kind) {
    const list = ordered(), all = list.map(g => g.chars).join('');
    if (kind === 1) return `print.html?chars=${encodeURIComponent(all)}`;
    const title = list.length === 1 ? list[0].name : '汉字练习';   // many names would not fit the page
    return `practice.html?chars=${encodeURIComponent(all)}&title=${encodeURIComponent(title)}`;
  }

  // ---------- actions ----------
  function addGroup(levelId) {
    const lv = levels.find(l => String(l.id) === String(levelId)), ids = new Set(S.groups.map(g => g.id));
    let n = 1;
    while (ids.has(`L${lv.id}-${n}`)) n++;
    S.groups.push({ id: `L${lv.id}-${n}`, level: String(lv.id), name: `${lv.name} 第${n}组`, chars: '' });
    save(); render();
  }
  function removeGroup(id) {
    const g = find(id);
    if (!g) return;
    if (chars(g).length && !confirm(`删除“${g.name}”？它的字会变成缺字，要重新分到别的组。`)) return;
    S.groups = S.groups.filter(x => x.id !== id);
    S.pick.delete(id);
    save(); savePick(); render();
  }
  async function copyJson() {
    const text = JSON.stringify(payload(), null, 1) + '\n';
    try {
      await navigator.clipboard.writeText(text);
      $('jsonBox').hidden = true;
      $('status').textContent = '已复制。粘贴到 data/groups.json 里就成了新的分组。';
    } catch (e) {
      $('jsonText').value = text;
      $('jsonBox').hidden = false;
      $('jsonText').select();
    }
  }
  async function resetAll() {
    if (!confirm('恢复 data/groups.json 原来的分组？这个浏览器里的修改会不见。')) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ }
    try {
      const d = await load();
      S.about = d.about; S.groups = d.groups; S.pick = new Set();
      savePick(); render();
    } catch (e) { fail('打不开分组资料（data/groups.json）', e); }
  }

  // ---------- wiring ----------
  $('levels').addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-name]')) {
      const g = find(t.dataset.name); if (!g) return;
      g.name = t.value; save();
    } else if (t.matches('[data-chars]')) {
      const g = find(t.dataset.chars); if (!g) return;
      g.chars = clean(t.value); save();
      t.closest('.grp').querySelector('.cnt').textContent = `${chars(g).length} 字`;
      refresh();
    }
  });
  $('levels').addEventListener('change', e => {
    const t = e.target;
    if (!t.matches('[data-pick]')) return;
    t.checked ? S.pick.add(t.dataset.pick) : S.pick.delete(t.dataset.pick);
    savePick(); refresh();
  });
  $('levels').addEventListener('click', e => {
    const add = e.target.closest('[data-add]'), rm = e.target.closest('[data-rm]');
    if (add) addGroup(add.dataset.add);
    if (rm) removeGroup(rm.dataset.rm);
  });
  $('all').addEventListener('click', () => { S.pick = new Set(S.groups.filter(g => levelOf(g)).map(g => g.id)); savePick(); render(); });
  $('none').addEventListener('click', () => { S.pick = new Set(); savePick(); render(); });
  $('print1').addEventListener('click', () => window.open(printUrl(1), '_blank'));
  $('print2').addEventListener('click', () => window.open(printUrl(2), '_blank'));
  $('copy').addEventListener('click', copyJson);
  $('reset').addEventListener('click', resetAll);

  // ---------- start ----------
  (async function start() {
    if (!levels.length) { fail('没有字的资料（data/sheets.js）'); return; }
    try {
      const d = await load();
      S.about = d.about; S.groups = d.groups;
    } catch (e) {
      fail('打不开分组资料（data/groups.json）。请在这个文件夹里运行 python3 -m http.server，再打开这个页面。', e);
      return;
    }
    try { S.pick = new Set(JSON.parse(localStorage.getItem(PICK_KEY)) || []); } catch (e) { S.pick = new Set(); }
    S.pick = new Set([...S.pick].filter(id => find(id)));
    render();
  })();
})();
