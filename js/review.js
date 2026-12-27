// review.html: draws the ticks, prints the next review sheet and takes the marks.
// The record is data/record.js. Marks made here wait in this browser until they are added to that file.
(function () {
  'use strict';
  var R = window.HZReview, data = window.HZ_SHEETS, record = window.HZ_RECORD, SIZE = 12;
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text) n.textContent = text;
    return n;
  };
  var load = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var store = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { if (window.logError) window.logError('could not save on this device', e); } };
  var today = new Date().toLocaleDateString('en-CA');
  var key = function (r) { return r.date + '|' + (r.ok || '') + '|' + (r.forgot || ''); };
  var inFile = record.reviews.map(key);
  var pending = load('zhbh.reviewPending', []).filter(function (r) { return inFile.indexOf(key(r)) < 0; });
  store('zhbh.reviewPending', pending);

  var list, sheet, marks = {};
  function refresh() {
    list = R.status({ sheets: record.sheets, reviews: record.reviews.concat(pending) });
    var by = {};
    list.forEach(function (c) { by[c.ch] = c; });
    // the sheet on paper stays the same until its marks are saved
    var held = load('zhbh.reviewSheet', '');
    sheet = held ? Array.from(held).map(function (ch) { return by[ch]; }).filter(Boolean) : [];
    if (!sheet.length) sheet = R.pick(list, SIZE);
    draw();
  }
  function draw() {
    var due = list.filter(function (c) { return c.due && c.due <= today; }).length;
    var next = list.map(function (c) { return c.due; }).filter(Boolean).sort()[0];
    $('dueText').textContent = due ? '今天要複習 ' + due + ' 個字，一張 ' + sheet.length + ' 個' : next ? '下次複習：' + next : '沒有要複習的字';
    $('count').textContent = '學會了 ' + list.filter(function (c) { return c.learned; }).length + ' 個字';

    var groups = $('groups');
    groups.textContent = '';
    var box = {};
    list.forEach(function (c) {
      if (!box[c.code]) {
        var g = groups.appendChild(el('div', { 'class': 'group' }));
        g.appendChild(el('h4', {}, c.code));
        box[c.code] = g.appendChild(el('div', { 'class': 'ticks han' }));
      }
      var kind = !c.learned ? 'traced' : c.last === 'forgot' ? 'forgot' : !c.due ? 'kept' : 'ok';
      var t = box[c.code].appendChild(el('div', { 'class': 'tick ' + kind }, c.ch));
      t.appendChild(el('i', {}, { traced: '·', forgot: '✗', kept: '★', ok: '✓' }[kind]));
    });

    var m = $('marks');
    m.textContent = '';
    sheet.forEach(function (c) {
      var b = m.appendChild(el('button', { type: 'button', 'class': 'mark han' }, c.ch));
      var note = b.appendChild(el('small', {}));
      var show = function () { b.dataset.v = marks[c.ch] || ''; note.textContent = marks[c.ch] === 'ok' ? '✓' : marks[c.ch] === 'forgot' ? '✗' : '？'; };
      b.addEventListener('click', function () {
        marks[c.ch] = marks[c.ch] === 'ok' ? 'forgot' : marks[c.ch] === 'forgot' ? '' : 'ok';
        show();
      });
      show();
    });
    $('pendingBox').hidden = !pending.length;
    $('out').value = pending.map(function (r) {
      return 'node tools/record.js review --date ' + r.date + (r.ok ? ' --ok ' + r.ok : '') + (r.forgot ? ' --forgot ' + r.forgot : '');
    }).join('\n');
  }
  function print() {
    var chars = sheet.map(function (c) { return c.ch; });
    store('zhbh.reviewSheet', chars.join(''));
    var area = $('printArea');
    area.textContent = '';
    var page = area.appendChild(el('div', { 'class': 'print-sheet rv' }));
    page.appendChild(el('h2', {}, 'Learning Chinese strokes as kangaroos · 复习'));
    var sub = page.appendChild(el('div', { 'class': 'sub' }));
    sub.appendChild(el('span', {}, today));
    sub.appendChild(el('span', {}, 'Name ______________'));
    var items = page.appendChild(el('div', { 'class': 'items' }));
    sheet.forEach(function (c, i) {
      var d = data.chars[c.ch], it = items.appendChild(el('div', { 'class': 'item' }));
      it.appendChild(el('b', {}, (i + 1) + '. ' + d.py));
      it.appendChild(el('span', { lang: 'zh-Hans' }, R.clue(c.ch, d.words, chars, function (x) { return data.chars[x].py; })));
      var boxes = it.appendChild(el('div', { 'class': 'boxes' }));
      boxes.appendChild(el('div'));
      boxes.appendChild(el('div'));
    });
    page.appendChild(el('div', { 'class': 'answers', lang: 'zh-Hans' }, chars.map(function (ch, i) { return (i + 1) + ' ' + ch; }).join('　')));
    window.print();
  }

  $('print').addEventListener('click', print);
  $('allOk').addEventListener('click', function () { sheet.forEach(function (c) { if (!marks[c.ch]) marks[c.ch] = 'ok'; }); draw(); });
  $('save').addEventListener('click', function () {
    var pickBy = function (v) { return sheet.filter(function (c) { return marks[c.ch] === v; }).map(function (c) { return c.ch; }).join(''); };
    var r = { date: today, ok: pickBy('ok'), forgot: pickBy('forgot') };
    if (!r.ok && !r.forgot) return;
    pending.push(r);
    store('zhbh.reviewPending', pending);
    store('zhbh.reviewSheet', '');
    marks = {};
    refresh();
  });
  $('copy').addEventListener('click', function () {
    $('out').select();
    if (navigator.clipboard) navigator.clipboard.writeText($('out').value).catch(function (e) { if (window.logError) window.logError('could not copy', e); });
  });
  if (record.praise && record.praise.length) {
    $('praiseBox').hidden = false;
    record.praise.forEach(function (f) { $('praise').appendChild(el('li', { lang: 'zh-Hans' }, f)); });
  }
  if (record.focus && record.focus.length) {
    $('focusBox').hidden = false;
    record.focus.forEach(function (f) { $('focus').appendChild(el('li', { lang: 'zh-Hans' }, f)); });
  }
  refresh();
})();
