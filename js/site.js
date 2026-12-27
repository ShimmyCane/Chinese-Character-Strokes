// The site's shared navigation and ⚙️: one list of pages for the homepage and every drawer.
// Every page loads this one file. A page that already has its own ⚙️ (the game) gets the links inside it.
(function () {
  'use strict';
  var VERSION = '0.12.0';   // keep equal to APP_VERSION in js/app.js (tools/test_site.js checks it)
  var ROOT = new URL('../', document.currentScript.src).href;

  var GROUPS = [
    { title: '✏️ 練一練', pages: [
      { path: 'game.html', icon: '✏️', name: '描紅遊戲', note: '用手指或筆，一筆一筆寫' },
      { path: 'sheet.html', icon: '▶️', name: '看筆順', note: '看動畫，也可以印這一張' }] },
    { title: '🖨️ 印練習紙', pages: [
      { path: 'print/index.html', icon: '📚', name: '全部練習紙', note: '現成的練習紙，按級別找' },
      { path: 'print/index.html#make', icon: '🛠️', name: '自己挑選', note: '選版式和故事組，直接列印' },
      { path: 'print/chapters/index.html', icon: '🆕', name: '章節練習紙', note: '每章十張，模板 A' },
      { path: 'print/groups/index.html', icon: '🗂️', name: '分組練習紙', note: '每組的 PDF' },
      { path: 'groups.html', icon: '✂️', name: '修改分組', note: '挑組、改組、再列印' },
      { path: 'practice.html', icon: '⌨️', name: '打字做練習紙', note: '自己打上要練的字' }] },
    { title: '🧩 模板', pages: [
      { path: 'print/templates/index.html', icon: '🧩', name: '模板樣張', note: 'A、B、C 三種版式' },
      { path: 'print/templates/ideas/index.html', icon: '💡', name: '新模板想法', note: '看一看，選喜歡的' }] }
  ];
  var HOME = { path: 'index.html', icon: '🏠', name: '首頁' };

  var page = location.href.split(/[?#]/)[0].replace(/\/$/, '/index.html').slice(ROOT.length) + (location.hash === '#make' ? '#make' : '');
  var isHere = function (p) { return p.path === page; };
  var el = function (tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text) n.textContent = text;
    return n;
  };

  var errors = [];
  function logError(msg) { errors.push(msg); showErrors(); }
  window.addEventListener('error', function (e) { logError(String(e.message || e.type)); });

  var CSS = [
    '[hidden]{display:none !important}',
    '.site-gear{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:1000;width:64px;height:64px;border-radius:50%;border:3px solid #3b3248;background:#d9ccf5;box-shadow:0 4px 0 #3b3248;font-size:30px;cursor:pointer;padding:0}',
    '.site-drawer{position:fixed;right:18px;bottom:calc(100px + env(safe-area-inset-bottom));z-index:1000;width:min(360px,92vw);max-height:70vh;overflow-y:auto;box-sizing:border-box;background:#fffdf7;color:#22262b;border:3px solid #3b3248;border-radius:20px;box-shadow:0 5px 0 #3b3248;padding:12px 16px;font:16px/1.5 "PingFang TC","Noto Sans TC",system-ui,sans-serif;text-align:left}',
    '.site-drawer h2{margin:0;font-size:22px}.site-drawer h3{margin:12px 0 6px;font-size:16px}',
    '.site-head{display:flex;justify-content:space-between;align-items:center}',
    '.site-x{min-width:48px;min-height:48px;border:2px solid #3b3248;border-radius:12px;background:#fff;font-size:20px;cursor:pointer}',
    '.site-link{display:flex;align-items:center;gap:8px;min-height:48px;box-sizing:border-box;margin:0 0 8px;padding:6px 12px;border:2px solid #3b3248;border-radius:14px;background:#fff;color:#22262b;text-decoration:none;font-size:17px}',
    '.site-link.home{background:#ffe29a;font-weight:700}',
    '.site-check{display:flex;align-items:center;gap:10px;min-height:48px}.site-check input{width:24px;height:24px}',
    '.site-errors{position:fixed;left:16px;right:100px;bottom:16px;z-index:999;max-height:30vh;overflow:auto;background:#fff;border:3px solid #d9604a;border-radius:14px;padding:8px 14px;font:14px/1.5 system-ui,sans-serif;color:#22262b}',
    '@media screen{body.site-pad{padding-bottom:104px}}',
    '@media print{.site-gear,.site-drawer,.site-errors,.site-pages{display:none !important}}'
  ].join('');

  function links(into) {
    into.appendChild(el('a', { 'class': 'site-link home', href: ROOT + HOME.path }, HOME.icon + ' ' + HOME.name));
    GROUPS.forEach(function (g) {
      var shown = g.pages.filter(function (p) { return !isHere(p); });
      if (!shown.length) return;
      into.appendChild(el('h3', {}, g.title));
      shown.forEach(function (p) {
        into.appendChild(el('a', { 'class': 'site-link', href: ROOT + p.path }, p.icon + ' ' + p.name));
      });
    });
  }

  var errorsOn = false, panel = null;
  try { errorsOn = localStorage.getItem('zhbh.siteErrors') === '1'; } catch (e) { /* storage blocked */ }
  function showErrors() {
    if (!panel) return;
    panel.hidden = !errorsOn;
    panel.textContent = errors.length ? errors.join('\n') : '目前沒有問題。';
    panel.style.whiteSpace = 'pre-wrap';
  }

  function build() {
    document.head.appendChild(el('style', {})).textContent = CSS;

    // the game has its own ⚙️ drawer: put the page links there, not a second button
    var own = document.getElementById('drawer');
    if (own && document.getElementById('gear')) {
      var box = el('div', { 'class': 'setting col site-pages' });
      box.appendChild(el('label', {}, '其他頁面'));
      var inner = el('div', {});
      links(inner);
      box.appendChild(inner);
      own.insertBefore(box, document.getElementById('notesBox').closest('.setting'));
      return;
    }

    var home = document.body.hasAttribute('data-home');
    var gear = el('button', { 'class': 'site-gear', type: 'button', 'aria-label': '設定', 'aria-expanded': 'false', 'aria-controls': 'siteDrawer' }, '⚙️');
    var drawer = el('aside', { 'class': 'site-drawer', id: 'siteDrawer' });
    drawer.hidden = true;
    var head = el('div', { 'class': 'site-head' });
    head.appendChild(el('h2', {}, '設定'));
    var close = head.appendChild(el('button', { 'class': 'site-x', type: 'button', 'aria-label': '關閉' }, '✖'));
    drawer.appendChild(head);
    drawer.appendChild(el('p', {}, home ? '這裡是首頁。點卡片打開頁面。' : '到首頁或其他頁面。'));
    if (!home) links(drawer);
    var check = el('label', { 'class': 'site-check' });
    var box2 = check.appendChild(el('input', { type: 'checkbox' }));
    box2.checked = errorsOn;
    check.appendChild(document.createTextNode('顯示錯誤'));
    drawer.appendChild(check);
    drawer.appendChild(el('p', {}, '版本 ' + VERSION));
    panel = el('div', { 'class': 'site-errors' });

    var open = function (yes) { drawer.hidden = !yes; gear.setAttribute('aria-expanded', String(yes)); };
    gear.addEventListener('click', function () { open(drawer.hidden); });
    close.addEventListener('click', function () { open(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });
    box2.addEventListener('change', function () {
      errorsOn = box2.checked;
      try { localStorage.setItem('zhbh.siteErrors', errorsOn ? '1' : '0'); } catch (e) { /* storage blocked */ }
      showErrors();
    });
    document.body.classList.add('site-pad');
    document.body.appendChild(panel);
    document.body.appendChild(drawer);
    document.body.appendChild(gear);
    showErrors();
  }

  window.Site = { groups: GROUPS, root: ROOT, version: VERSION };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
