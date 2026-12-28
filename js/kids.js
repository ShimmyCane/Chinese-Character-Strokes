// Shared by the home page and review.html: the two children on this device, and their weekly sheets.
// A name is typed by a parent and stays in this browser (localStorage); it is never in the repo or sent anywhere.
(function () {
  'use strict';
  var load = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  var store = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { if (window.logError) window.logError('could not save on this device', e); } };
  var key = function (r) { return [r.date, r.what || '', r.result || '', r.ok || '', r.forgot || ''].join('|'); };
  var safe = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var name = function (child) { return String(load('zhbh.name.' + child, '') || child.toUpperCase()); };
  var setName = function (child, v) { store('zhbh.name.' + child, v.trim().slice(0, 20)); };
  // marks made on this device that data/record.js does not hold yet
  function pending(child) {
    var record = window.HZ_RECORD[child], done = record.reviews.concat(record.skills).map(key);
    var left = load('zhbh.pending.' + child, []).filter(function (r) { return done.indexOf(key(r)) < 0; });
    store('zhbh.pending.' + child, left);
    return left;
  }
  function add(child, lines) { store('zhbh.pending.' + child, pending(child).concat(lines)); }
  var thisWeek = function () { return Math.max(0, window.HZWeekly.weekOf(new Date().toLocaleDateString('en-CA'))); };
  function ticks(child) {
    var record = window.HZ_RECORD[child];
    return window.HZReview.status({ sheets: record.sheets, reviews: record.reviews.concat(pending(child).filter(function (r) { return !r.what; })) });
  }
  var plan = function (child, n) { return window.HZWeekly.plan(window.HZ_WEEKLY, window.HZ_SHEETS, window.HZ_RECORD[child], ticks(child), n, child === 'b' ? 1 : 0); };
  var pages = function (child, n) {
    var p = plan(child, n), who = safe(name(child));
    return window.HZWeekly.front(window.HZ_SHEETS, p, who) + window.HZWeekly.back(window.HZ_SHEETS, p, who);
  };
  window.HZKids = { name: name, setName: setName, pending: pending, add: add, thisWeek: thisWeek, ticks: ticks, plan: plan, pages: pages };
})();
