// The review rule, shared by review.html and the tools. One tick per character once it has been written alone.
// It comes back 3, 7, 14, 30 and 60 days later (the Learning Kangaroo spacing). Forgot: start again at 3 days.
// Remembered five times running: kept.
(function (root) {
  'use strict';
  var GAPS = [3, 7, 14, 30, 60];
  function addDays(date, n) {
    var d = new Date(date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  // record -> [{ ch, learned, stage, last: 'ok'|'forgot'|null, due: date|null, code }], in the order learned
  function status(record) {
    var map = new Map();
    record.sheets.forEach(function (s) {
      Array.from(s.chars).forEach(function (ch) {
        var old = map.get(ch), wrote = s.how === 'wrote';
        if (old && (old.learned || !wrote)) return;
        map.set(ch, { ch: ch, code: s.code, learned: wrote ? s.date : null, stage: 0, last: null, due: wrote ? addDays(s.date, GAPS[0]) : null });
      });
    });
    record.reviews.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }).forEach(function (r) {
      var mark = function (ch, ok) {
        var c = map.get(ch);
        // written from a weekly sheet with no finished worksheet on record: it counts all the same
        if (!c) map.set(ch, c = { ch: ch, code: '複習卷', learned: null, stage: 0, last: null, due: null });
        if (!c.learned && !ok && c.code === '複習卷') c.last = 'forgot';
        if (!c.learned) { if (!ok) return; c.learned = r.date; c.stage = 0; }   // a traced character written from memory earns its tick
        else c.stage = ok ? c.stage + 1 : 0;
        c.last = ok ? 'ok' : 'forgot';
        c.due = c.stage >= GAPS.length ? null : addDays(r.date, GAPS[c.stage]);
      };
      Array.from(r.ok || '').forEach(function (ch) { mark(ch, true); });
      Array.from(r.forgot || '').forEach(function (ch) { mark(ch, false); });
    });
    return Array.from(map.values());
  }
  // the next review sheet: forgotten first, then the longest due, then the soonest.
  // Ties take one from each worksheet in turn, so a sheet is a mix and not all numbers.
  function pick(list, n) {
    var seen = {};
    return list.filter(function (c) { return c.due; }).map(function (c, i) { seen[c.code] = (seen[c.code] || 0) + 1; return [c, seen[c.code] * 1000 + i]; }).sort(function (a, b) {
      var x = a[0], y = b[0];
      return (y.last === 'forgot') - (x.last === 'forgot') || (x.due < y.due ? -1 : x.due > y.due ? 1 : a[1] - b[1]);
    }).slice(0, n).map(function (p) { return p[0]; });
  }
  // one word to prompt with, the answer blanked; the word that gives away the fewest other answers
  function prompt(ch, words, others) {
    var score = function (w) { return Array.from(w).filter(function (c) { return c !== ch && others.indexOf(c) >= 0; }).length; };
    var best = (words || []).filter(function (w) { return w.indexOf(ch) >= 0; }).sort(function (a, b) { return score(a) - score(b); })[0];
    return best ? best.split(ch).join('□') : '□';
  }
  // the same, with any other answer in the word shown as its pinyin, so the sheet gives nothing away
  function clue(ch, words, others, py) {
    return Array.from(prompt(ch, words, others)).map(function (c) { return c !== ch && others.indexOf(c) >= 0 ? ' ' + py(c) + ' ' : c; }).join('').trim();
  }
  var api = { GAPS: GAPS, addDays: addDays, status: status, pick: pick, prompt: prompt, clue: clue };
  root.HZReview = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
