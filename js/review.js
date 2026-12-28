// review.html: the weekly sheets for this week and the next three, the marks, and the ticks, for child a or b.
// The record is data/record.js. Marks made here wait in this browser until they are added to that file.
(function () {
  'use strict';
  var R = window.HZReview, W = window.HZWeekly, data = window.HZ_SHEETS, content = window.HZ_WEEKLY;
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
  var key = function (r) { return [r.date, r.what || '', r.result || '', r.ok || '', r.forgot || ''].join('|'); };
  var NOW = Math.max(0, W.weekOf(today));
  var SKILLS = [['order', '排一排'], ['own', '自己寫一句話']], RESULTS = [['alone', '自己會'], ['help', '要幫忙'], ['notyet', '還不會']];

  var child = load('zhbh.child', 'a') === 'b' ? 'b' : 'a', week = NOW, marks = {}, skill = {}, record, pending, list;
  function open() {
    record = window.HZ_RECORD[child];
    var done = record.reviews.concat(record.skills).map(key);
    pending = load('zhbh.pending.' + child, []).filter(function (r) { return done.indexOf(key(r)) < 0; });
    store('zhbh.pending.' + child, pending);
    marks = {}; skill = {};
    refresh();
  }
  var plan = function (n) { return W.plan(content, data, record, list, n, child === 'b' ? 1 : 0); };
  var pages = function (p) { var who = child.toUpperCase(); return W.front(data, p, who) + W.back(data, p, who); };

  function refresh() {
    list = R.status({ sheets: record.sheets, reviews: record.reviews.concat(pending.filter(function (r) { return !r.what; })) });
    draw();
  }
  function draw() {
    Array.prototype.forEach.call(document.querySelectorAll('#kids button'), function (b) { b.classList.toggle('on', b.dataset.child === child); });
    var weeks = $('weeks'), p = plan(week);
    weeks.textContent = '';
    [0, 1, 2, 3].forEach(function (i) {
      var n = NOW + i, b = weeks.appendChild(el('button', { type: 'button', 'class': 'tag' + (n === week ? ' on' : '') }, W.mondayOf(n) + ' · ' + plan(n).fam.part));
      b.addEventListener('click', function () { week = n; marks = {}; skill = {}; draw(); });
    });
    $('preview').innerHTML = pages(p);

    var m = $('marks');
    m.textContent = '';
    p.tested.forEach(function (ch) {
      var b = m.appendChild(el('button', { type: 'button', 'class': 'mark han' }, ch));
      var note = b.appendChild(el('small', {}));
      var show = function () { b.dataset.v = marks[ch] || ''; note.textContent = marks[ch] === 'ok' ? '✓' : marks[ch] === 'forgot' ? '✗' : '？'; };
      b.addEventListener('click', function () { marks[ch] = marks[ch] === 'ok' ? 'forgot' : marks[ch] === 'forgot' ? '' : 'ok'; show(); });
      show();
    });
    var sk = $('skills');
    sk.textContent = '';
    SKILLS.forEach(function (s) {
      var row = sk.appendChild(el('div', { 'class': 'row' }));
      row.appendChild(el('b', {}, s[1]));
      RESULTS.forEach(function (r) {
        var b = row.appendChild(el('button', { type: 'button', 'class': 'tag' + (skill[s[0]] === r[0] ? ' on' : '') }, r[1]));
        b.addEventListener('click', function () { skill[s[0]] = skill[s[0]] === r[0] ? '' : r[0]; draw(); });
      });
      var last = record.skills.concat(pending).filter(function (x) { return x.what === s[0]; }).pop();
      if (last) row.appendChild(el('span', { 'class': 'muted' }, last.date + ' ' + RESULTS.filter(function (r) { return r[0] === last.result; })[0][1]));
    });

    $('pendingBox').hidden = !pending.length;
    $('out').value = pending.map(function (r) {
      var start = 'node tools/record.js ' + (r.what ? 'skill' : 'review') + ' --child ' + child + ' --date ' + r.date;
      return r.what ? start + ' --what ' + r.what + ' --result ' + r.result : start + (r.ok ? ' --ok ' + r.ok : '') + (r.forgot ? ' --forgot ' + r.forgot : '');
    }).join('\n');

    ['praise', 'focus'].forEach(function (k) {
      $(k + 'Box').hidden = !record[k].length;
      $(k).textContent = '';
      record[k].forEach(function (f) { $(k).appendChild(el('li', { lang: 'zh-Hans' }, f)); });
    });

    $('count').textContent = '學會了 ' + list.filter(function (c) { return c.learned; }).length + ' 個字';
    var groups = $('groups'), box = {};
    groups.textContent = '';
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
  }
  function print(weeks) {
    $('printArea').innerHTML = weeks.map(function (n) { return pages(plan(n)); }).join('');
    window.print();
  }

  Array.prototype.forEach.call(document.querySelectorAll('#kids button'), function (b) {
    b.addEventListener('click', function () { child = b.dataset.child; store('zhbh.child', child); week = NOW; open(); });
  });
  $('print').addEventListener('click', function () { print([week]); });
  $('printAll').addEventListener('click', function () { print([NOW, NOW + 1, NOW + 2, NOW + 3]); });
  $('allOk').addEventListener('click', function () { plan(week).tested.forEach(function (ch) { if (!marks[ch]) marks[ch] = 'ok'; }); draw(); });
  $('save').addEventListener('click', function () {
    var by = function (v) { return Object.keys(marks).filter(function (c) { return marks[c] === v; }).join(''); };
    var r = { date: today, ok: by('ok'), forgot: by('forgot') };
    if (r.ok || r.forgot) pending.push(r);
    SKILLS.forEach(function (s) { if (skill[s[0]]) pending.push({ date: today, what: s[0], result: skill[s[0]] }); });
    store('zhbh.pending.' + child, pending);
    marks = {}; skill = {};
    refresh();
  });
  $('copy').addEventListener('click', function () {
    $('out').select();
    if (navigator.clipboard) navigator.clipboard.writeText($('out').value).catch(function (e) { if (window.logError) window.logError('could not copy', e); });
  });
  open();
})();
