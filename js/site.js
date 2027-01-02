// The site's shared navigation and ⚙️: one list of pages for the homepage and every drawer.
// Every page loads this one file. A page that already has its own ⚙️ (the game) gets the links inside it.
(function () {
  'use strict';
  var VERSION = '0.28.0';
  var CHANGELOG = [
  '0.28.0 首頁和 ⚙️ 加入「讀懂故事」：讀故事的六個層次',
  '0.27.0 首頁一按印本週複習卷；名字只存在裝置上；記結果更清楚；看筆順在手機上更短',
    '0.26.0 中文小測：所有念出來的句子都用預先錄好的聲音（六種變化）；聽起來怪的請按 🚩',
    '0.25.0 中文小測：每個畫面有 🚩 可以記問題；部分句子用預先錄好的聲音（六種變化，隨機播放）',
    '0.24.0 中文小測：從最基本開始，一輪十題，可以一直做下一輪；程度到高中；高級題目用中文作答',
    '0.23.0 中文小測：認字量（認識多少字）和學習計畫（程度、本週要做什麼、下一批字）',
    '0.22.0 中文小測：十級（到小學畢業和初一），題目跟著答案變難變易；登入後成績存到家庭資料庫',
    '0.21.0 中文小測換上自己畫的動物（小牛、小狗、牛媽媽、老虎），右上角選是誰；四種顏色，能力地圖變成四條小路',
  '0.20.1 中文小測：右上角切換小朋友 A、B（和複習頁一致），⚙️ 移到上方，不再擋住按鈕',
  '0.20.0 中文小測新增「能力地圖」：每個回答和老師的記號都按日期保存（小朋友 a、b 分開），看得出會了什麼、下一課教什麼，可以存備份',
  '0.19.0 新增「中文小測」（check.html）：聽、說、讀、寫五級，說話任務和上課錄音',
  '0.18.0 首頁更簡單；模板樣張改成點圖打開，加上收起的 A、B、C；「新模板想法」換成 Quick Detail 連結',
  '0.17.0 打印頁分類改名：小羊上山、中文小學、插隊落戶；拿掉故事組',
  '0.16.0 練習紙上的字都有一句例句了',
  '0.15.0 練習紙全部改用 Ying 版式（黑白、每面五字、前兩格淡字描寫）；A、B、C 版式收起',
  '0.14.1 新模板樣張：D 詞花、F 對對碰',
  '0.14.0 新增複習頁（review.html）：兩個小朋友各有記錄；每週一張部首家族複習卷，可以先看四週、直接列印；學會的字打勾',
  '0.13.0 ⚙️ 每一頁都一樣：說明、介面語言（简体中文預設、繁體中文、English）、讀音的聲音（先用普通話）、家庭登入、改進意見、版本記錄',
  '0.12.0 新首頁：所有頁面分類排好；每一頁都有 ⚙️，可以回首頁和去其他頁面。描紅遊戲搬到 game.html',
  '0.11.0 ⚙️ 加入「看模板樣張」連結（print/templates：A 會寫字、B 每頁五字、C 卡片式）；新增中級自己的練習紙（print/personal，模板 C）',
  '0.10.2 第五級練習紙：每張對應照片中的一頁（7 字），未在照片中的 7 字單獨一張',
  '0.10.1 第五級練習紙按照照片的頁次排列（每頁 7 字），未在照片中的 7 字排在最後',
  '0.10.0 修正：描紅遊戲打不開、答案只示範一次、換字時動畫沒停、設定排版、畫筆、繁體連結、瀏覽器列印；打印頁重新排版（現成練習紙和自己挑選兩個分頁）',
  '0.9.0 生成練習紙頁（generator.html）：按故事組（書）選組，A、B 版式，簡繁，頁數依各組字數而定，可直接列印',
  '0.8.0 練習紙：A 版式標題為 Writing Chinese Worksheet，其餘英文移除；空格可選 25% 淡影描寫；B 版式每頁底下加一句趣味話；英文行預設關閉',
  '0.7.2 練習紙版式改由 data/layout.json 設定（node tools/build_layout.js），輸出不變',
  '0.7.1 練習紙加「另一種版式」按鈕（學校練習紙版式，可按字或整級打開），頁首統一為 Learning Chinese strokes as kangaroos',
  '0.7.0 設定可選簡體（預設）或繁體，練習紙跟著改；練習紙題頭改為 Learning Chinese strokes as kangaroos；每張一句趣味話；每字一段故事（data/blurbs.json）',
  '0.6.0 分組練習紙：每 60 字分組（groups.html 可改、可選），兩種版式（學校練習紙版式與 Kangaroo 版式），practice.html 按字生成',
  '0.5.0 練習紙：題頭改為 Learning Chinese strokes as kangaroos；每頁底下一句趣味話；新增分級一至五（各 200 字，由易到難）',
  '0.4.0 練習紙：五級 310 字，列印頁（每張和每級的 PDF）',
  '0.3.0 練習紙改版：直線大格子，一格多一筆，其餘自己寫；加第五級',
  '0.2.0 練習紙（📄）：第一、二級 120 字，筆順動畫，雙面列印',
  '0.1.0 第一版：按上傳日期分頁，描紅、筆順提示、寫錯給答案，改進意見',
  ];
  var ROOT = new URL('../', document.currentScript.src).href;

  var GROUPS = [
    { title: '✏️ 練一練', pages: [
      { path: 'game.html', icon: '✏️', name: '描紅遊戲', note: '用手指或筆，一筆一筆寫' },
      { path: 'sheet.html', icon: '▶️', name: '看筆順', note: '看動畫，也可以印這一張' },
      { path: 'review.html', icon: '🔁', name: '複習', note: '看看還記不記得' },
      { path: 'check.html', icon: '📝', name: '中文小測', note: '聽說讀寫，還能錄下一堂課' },
      { path: 'https://shimmycane.github.io/Index/03%20Projects/My%20Curiosities/reading/levels.html', icon: '🪜', name: '讀懂故事', note: '讀故事的六個層次' }] },
    { title: '🖨️ 印練習紙', pages: [
      { path: 'print/index.html', icon: '📚', name: '全部練習紙', note: '現成的練習紙，按級別找' },
      { path: 'practice.html', icon: '⌨️', name: '打字做練習紙', note: '自己打上要練的字' }] },
    { title: '🧩 模板', pages: [
      { path: 'print/templates/index.html', icon: '🧩', name: '模板樣張', note: '主要版式和新版式' },
      { path: 'https://shimmycane.github.io/Quick-Detail/', icon: '💡', name: 'Quick Detail', note: '畫草圖，聊新模板' }] }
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
    '.site-sec{padding:10px 0;border-bottom:2px dashed rgba(59,50,72,.18);font-size:16px}',
    '.site-label{font-weight:700;font-size:18px}.site-hint{font-size:14px;color:#6b5d7b;margin:2px 0}',
    '.site-select,.site-btn,.site-sec input,.site-sec textarea,[data-lang-slot] select{min-height:48px;box-sizing:border-box;border:2px solid #3b3248;border-radius:12px;background:#fff;color:#22262b;font:16px system-ui,sans-serif;padding:6px 10px;margin:4px 6px 0 0}',
    '.site-sec > .site-select,.site-sec textarea,.site-sec input{width:100%}.site-btn{cursor:pointer}.site-sec ul{margin:6px 0 0;padding-left:20px;font-size:14px;white-space:pre-line}',
    '.site-sec .site-link{margin-bottom:8px}.site-sec summary{min-height:44px;line-height:44px;cursor:pointer}',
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
        into.appendChild(el('a', { 'class': 'site-link', href: /^https:/.test(p.path) ? p.path : ROOT + p.path }, p.icon + ' ' + p.name));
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

  var LANGS = [['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文'], ['en', 'English']];
  var read = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  var write = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
  var lang = read('zhbh.lang', 'zh-Hans');

  // Mandarin for reading aloud: the voice picked in ⚙️, else zh-CN, else zh-TW. Never Cantonese by default.
  function voice(list) {
    var name = read('zhbh.voice', '');
    var find = function (f) { return list.filter(f)[0]; };
    return find(function (v) { return v.name === name; }) || find(function (v) { return /^zh[-_]CN/i.test(v.lang); }) ||
      find(function (v) { return /^zh[-_]TW/i.test(v.lang); }) || null;
  }

  // a new language reloads the page; a Chinese one also sets the script of the characters and worksheets
  function setLang(v) {
    write('zhbh.lang', v);
    if (v !== 'en') {
      var script = v === 'zh-Hant' ? 'traditional' : 'simplified';
      write('zhbh.script', JSON.stringify(script));
      try {
        var s = JSON.parse(read('zhbh.settings', '{}')); s.script = script; write('zhbh.settings', JSON.stringify(s));
      } catch (e) { /* unreadable settings are replaced by the game */ }
    }
    location.reload();
  }
  function langSelect() {
    var sel = el('select', { 'class': 'site-select', 'aria-label': '介面語言' });
    LANGS.forEach(function (l) { sel.appendChild(el('option', { value: l[0] }, l[1])); });
    sel.value = lang;
    sel.addEventListener('change', function () { setLang(sel.value); });
    return sel;
  }
  function voiceSelect() {
    var sel = el('select', { 'class': 'site-select', 'aria-label': '讀音的聲音' });
    function fill() {
      sel.textContent = '';
      sel.appendChild(el('option', { value: '' }, '自動（普通話）'));
      if ('speechSynthesis' in window) speechSynthesis.getVoices().forEach(function (v) {
        if (/^zh/i.test(v.lang)) sel.appendChild(el('option', { value: v.name }, v.name + ' (' + v.lang + ')'));
      });
      sel.value = read('zhbh.voice', '');
      if (sel.selectedIndex < 0) sel.value = '';
    }
    fill();
    if ('speechSynthesis' in window) speechSynthesis.addEventListener('voiceschanged', fill);
    sel.addEventListener('change', function () { write('zhbh.voice', sel.value); location.reload(); });
    return sel;
  }

  function section(title, hint) {
    var box = el('div', { 'class': 'site-sec' });
    if (title) box.appendChild(el('div', { 'class': 'site-label' }, title));
    if (hint) box.appendChild(el('div', { 'class': 'site-hint' }, hint));
    return box;
  }
  function add(parent, tag, attrs, text) { return parent.appendChild(el(tag, attrs, text)); }

  function familyBlock() {
    var box = section('家庭登入', '登入後，意見也會存到家庭資料庫');
    add(box, 'p', { 'class': 'site-hint', id: 'familyStatus' });
    var form = add(box, 'form', { id: 'familyForm' });
    add(form, 'input', { id: 'familyEmail', type: 'email', autocomplete: 'username', placeholder: '電子郵件', required: '' });
    add(form, 'input', { id: 'familyPassword', type: 'password', autocomplete: 'current-password', placeholder: '密碼', required: '' });
    add(form, 'button', { 'class': 'site-btn', type: 'submit' }, '🔑 登入');
    add(box, 'button', { 'class': 'site-btn', type: 'button', id: 'familyOut', hidden: '' }, '🚪 登出');
    add(box, 'button', { 'class': 'site-btn', type: 'button', id: 'familyCheck' }, '🔎 檢查資料庫');
    add(box, 'p', { 'class': 'site-hint', id: 'dbCheck' });
    return box;
  }
  function notesBlock() {
    var box = section('給我們的改進意見', '寫下你覺得哪裡可以更好');
    add(box, 'textarea', { id: 'noteText', rows: '3', placeholder: '哪裡可以更好？' });
    add(box, 'button', { 'class': 'site-btn', type: 'button', id: 'noteSave' }, '儲存意見');
    add(box, 'button', { 'class': 'site-btn', type: 'button', id: 'noteCopy' }, '複製意見');
    var f = add(box, 'select', { id: 'noteFilter', 'class': 'site-select' });
    add(f, 'option', { value: 'open' }, '未處理');
    add(f, 'option', { value: 'all' }, '全部');
    add(box, 'ul', { id: 'noteList' });
    return box;
  }
  function versionBlock() {
    var box = section('版本 ' + VERSION);
    var d = add(box, 'details', {});
    add(d, 'summary', {}, '版本記錄');
    var ul = add(d, 'ul', { 'class': 'changelog' });
    CHANGELOG.forEach(function (l) { add(ul, 'li', {}, l); });
    return box;
  }
  function about(home, game) {
    return home ? '這裡是首頁。點卡片打開頁面。在這裡可以換語言、留意見。'
      : game ? '看拼音，一筆一筆寫字。在這裡調整遊戲、換語言、留意見。'
      : '在這裡換語言、到其他頁面、留意見。';
  }

  function script(path) {
    var s = el('script', { src: ROOT + path });
    s.async = false;
    document.body.appendChild(s);
  }

  function build() {
    document.head.appendChild(el('style', {})).textContent = CSS;
    var home = document.body.hasAttribute('data-home');
    var own = document.getElementById('drawer');   // the game has its own ⚙️ drawer: add to it, not a second button
    var game = !!(own && document.getElementById('gear'));
    var drawer = own, gear, close;
    if (!game) {
      gear = el('button', { 'class': 'site-gear', type: 'button', 'aria-label': '設定', 'aria-expanded': 'false', 'aria-controls': 'siteDrawer' }, '⚙️');
      drawer = el('aside', { 'class': 'site-drawer', id: 'siteDrawer' });
      drawer.hidden = true;
      var head = add(drawer, 'div', { 'class': 'site-head' });
      add(head, 'h2', {}, '設定');
      close = add(head, 'button', { 'class': 'site-x', type: 'button', 'aria-label': '關閉' }, '✖');
    }

    // the standard order: description, controls, toggles (pages, family, errors), notes, version
    var top = [section('', about(home, game)), section('介面語言', '簡體中文是預設'), section('讀音的聲音', '想要女聲，可以在這裡挑')];
    top[1].appendChild(langSelect());
    top[2].appendChild(voiceSelect());
    var after = game ? drawer.firstElementChild.nextSibling : null;
    top.forEach(function (n) { drawer.insertBefore(n, after); });

    if (!home) {
      var pages = section('其他頁面');
      pages.classList.add('site-pages');
      links(pages);
      drawer.appendChild(pages);
    }
    drawer.appendChild(familyBlock());
    if (game) {
      drawer.appendChild(document.getElementById('errorSetting'));
    } else {
      var check = add(drawer, 'label', { 'class': 'site-check' });
      var tick = add(check, 'input', { type: 'checkbox' });
      tick.checked = errorsOn;
      check.appendChild(document.createTextNode('顯示錯誤'));
      tick.addEventListener('change', function () {
        errorsOn = tick.checked; write('zhbh.siteErrors', errorsOn ? '1' : '0'); showErrors();
      });
    }
    drawer.appendChild(notesBlock());
    drawer.appendChild(versionBlock());

    if (!game) {
      panel = el('div', { 'class': 'site-errors' });
      var open = function (yes) { drawer.hidden = !yes; gear.setAttribute('aria-expanded', String(yes)); };
      gear.addEventListener('click', function () { open(drawer.hidden); });
      close.addEventListener('click', function () { open(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });
      document.body.classList.add('site-pad');
      document.body.appendChild(panel);
      document.body.appendChild(drawer);
      document.body.appendChild(gear);
      showErrors();
      window.logError = function (msg, err) { logError(msg + (err ? ': ' + (err.message || err) : '')); };
    }
    var slot = document.querySelector('[data-lang-slot]');
    if (slot) slot.appendChild(langSelect());
    // pages that don't load these themselves get them here, for the notes box and the sign-in
    if (!document.querySelector('script[src$="js/family.js"]')) { script('js/family.js'); script('js/notes.js'); }
    script('data/i18n.js');
  }

  // ---------- translation (data/i18n.js, built from data/i18n.json) ----------
  // The page's own words only: never the characters being practised or anything that gets printed.
  var SKIP = 'script,style,svg,textarea,.paper,.sheet,#printArea,#preview,#pickGrid,#big,.traceBoard,#chars,.chars,.han,#strokes,#tip,.story,#py,#meta,#noteList,#errorList,.site-errors,.site-select,[data-lang-slot] select';
  var NUMS = '零一二三四五六七八九十';
  var dict = null, patterns = [];
  function lookup(t) {
    if (dict[t] !== undefined) return dict[t];
    for (var i = 0; i < patterns.length; i++) {
      var m = t.match(patterns[i].re);
      if (!m) continue;
      var out = patterns[i].to.split('{}');
      return out.reduce(function (all, part, k) {
        var g = m[k];
        if (k && lang === 'en' && g.length === 1 && NUMS.indexOf(g) > 0) g = String(NUMS.indexOf(g));
        return all + (k ? (lookup(g) || g) : '') + part;
      }, '');
    }
    // an icon in front, or parts joined by " · ": translate the words and keep the rest
    var icon = t.match(/^([^\p{L}\p{N}#{]+?)\s*([\p{L}\p{N}].*)$/u);
    if (icon) { var rest = lookup(icon[2]); if (rest !== undefined) return icon[1] + ' ' + rest; }
    if (t.indexOf(' · ') > 0) {
      var any = false;
      var parts = t.split(' · ').map(function (p) { var r = lookup(p); if (r !== undefined) any = true; return r === undefined ? p : r; });
      if (any) return parts.filter(function (p, k) { return p !== parts[k - 1]; }).join(' · ');
    }
    return undefined;
  }
  function words(s) {
    var t = s.replace(/\s+/g, ' ').trim();
    if (!t) return s;
    var r = lookup(t);
    return r === undefined || r === t ? s : s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0];
  }
  function node(n) {
    if (n.nodeType === 3) {
      if (n.parentElement && n.parentElement.closest(SKIP)) return;
      var v = words(n.nodeValue);
      if (v !== n.nodeValue) n.nodeValue = v;
      return;
    }
    if (n.nodeType !== 1) return;
    ['placeholder', 'aria-label', 'title'].forEach(function (a) {
      if (n.hasAttribute(a) && !n.closest('svg,.paper,#printArea')) {
        var w = words(n.getAttribute(a));
        if (w !== n.getAttribute(a)) n.setAttribute(a, w);
      }
    });
    for (var c = n.firstChild; c; c = c.nextSibling) node(c);
  }
  function translate() {
    document.documentElement.lang = lang;
    dict = (window.I18N || {})[lang];
    if (!dict) return;
    patterns = Object.keys(dict).filter(function (k) { return k.indexOf('{}') >= 0; }).sort(function (a, b) { return b.length - a.length; }).map(function (k) {
      var re = k.split('{}').map(function (p) { return p.replace(/[.*+?^$()|[\]\\]/g, '\\$&'); }).join('(.+?)');
      return { re: new RegExp('^' + re + '$'), to: dict[k] };
    });
    // the select's own option names stay as they are; the voice list's first line is translated
    node(document.body);
    document.title = words(document.title);
    Array.prototype.forEach.call(document.querySelectorAll('.site-select option[value=""], #noteFilter option'), function (o) { o.textContent = words(o.textContent); });
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'characterData') node(m.target);
        else Array.prototype.forEach.call(m.addedNodes, node);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  window.Site = { groups: GROUPS, root: ROOT, version: VERSION, changelog: CHANGELOG, lang: lang, voice: voice, translate: translate };
  build();
})();
