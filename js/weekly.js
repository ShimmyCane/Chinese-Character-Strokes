// The weekly review sheet (template E): front = one root family, back = other ways of using characters.
// Shared by review.html and tools/build_weekly.js. The words come from data/families/*.json and data/sentences.json.
(function (root) {
  'use strict';
  var START = '2026-12-28';   // Monday of week 0
  var levelMap = null;
  function levels(sheets) {
    if (levelMap) return levelMap;
    levelMap = {};
    sheets.levels.forEach(function (l) {
      if (typeof l.id === 'number') Array.from(l.chars).forEach(function (c) { if (!levelMap[c]) levelMap[c] = l.id; });
    });
    return levelMap;
  }
  var han = function (s) { return Array.from(s).filter(function (c) { return /\p{Script=Han}/u.test(c); }); };
  var known = function (sheets, text, level) { return han(text).every(function (c) { return levels(sheets)[c] <= level; }); };

  // is ch really built on this part, with the part written first?
  function hasRoot(sheets, fam, ch) {
    var d = sheets.chars[ch], p = sheets.chars[fam.part];
    if (!d || d.rad !== fam.part) return false;
    if (d.struct === '左右' || d.struct === '左中右') return true;
    return d.struct === '上下' && !!p && d.names.slice(0, fam.strokes).join() === p.names.slice(0, fam.strokes).join();
  }

  // the part of a family this level can use
  function forLevel(sheets, fam, level) {
    var lv = levels(sheets), ok = function (c) { return lv[c] <= level; };
    var sounds = fam.sounds && fam.sounds.chars.filter(function (x) { return ok(x[0]); });
    var lines = sounds && fam.sounds.sentences.filter(function (s) { return ok(s[1]) && known(sheets, s[0].replace('□', ''), level); });
    return {
      does: fam.does.chars.filter(function (x) { return ok(x[0]); }),
      sounds: lines && lines.length >= 2 ? { title: fam.sounds.title, chars: sounds, sentences: lines.slice(0, 4) } : null,
      find: fam.find.filter(ok)
    };
  }

  // everything wrong with a family file, as sentences a writer can act on
  function checkFamily(sheets, fam) {
    var bad = [], lv = levels(sheets);
    var need = function (c, where) { if (!sheets.chars[c] || !lv[c]) bad.push(where + ': ' + c + ' is not in levels 1 to 5'); };
    ['part', 'py', 'en', 'zh'].forEach(function (k) { if (!fam[k]) bad.push('missing "' + k + '"'); });
    if (!(fam.strokes > 0)) bad.push('"strokes" must be the number of strokes in the part');
    if (!fam.does || !fam.does.title || !(fam.does.chars || []).length || !Array.isArray(fam.find)) return bad.concat('needs does.title, does.chars and find');
    fam.does.chars.forEach(function (x) {
      need(x[0], 'does');
      if (sheets.chars[x[0]] && !hasRoot(sheets, fam, x[0])) bad.push('does: ' + x[0] + ' is not built on ' + fam.part + ' with that part written first');
      if (!x[1] || !x[2] || x[2].indexOf(x[0]) < 0) bad.push('does: ' + x[0] + ' needs English and a word containing it');
      else han(x[2]).forEach(function (c) { need(c, 'word ' + x[2]); });
    });
    if (fam.sounds) {
      var names = fam.sounds.chars.map(function (x) { return x[0]; });
      names.forEach(function (c) { need(c, 'sounds'); if (sheets.chars[c] && !hasRoot(sheets, fam, c)) bad.push('sounds: ' + c + ' is not built on ' + fam.part); });
      fam.sounds.sentences.forEach(function (s) {
        if (s[0].split('□').length !== 2 || names.indexOf(s[1]) < 0) bad.push('sounds: "' + s[0] + '" needs one □ and an answer from the list');
        han(s[0]).forEach(function (c) { need(c, 'sentence ' + s[0]); });
      });
    }
    fam.find.forEach(function (c) { need(c, 'find'); });
    var withPart = fam.find.filter(function (c) { return sheets.chars[c] && sheets.chars[c].rad === fam.part; }).length;
    if (withPart < 2 || fam.find.length - withPart < 2 || fam.find.length > 8) bad.push('find: give up to 8 characters, at least 2 with ' + fam.part + ' and 2 without');
    [3, 5].forEach(function (level) {
      var n = forLevel(sheets, fam, level).does.length;
      if (n < 2) bad.push('does: only ' + n + ' characters at level ' + level + ' or below, give at least 2');
    });
    return bad;
  }

  function checkSentences(sheets, list) {
    var bad = [];
    list.forEach(function (s, i) {
      var text = (s.parts || []).join(''), where = 'sentence ' + (i + 1) + ' ' + text + ': ';
      if (!s.parts || s.parts.length < 3 || s.parts.length > 5) bad.push(where + 'needs 3 to 5 parts');
      if (han(text).length > 9) bad.push(where + 'at most 9 characters');
      if (!s.blank || text.split(s.blank).length !== 2) bad.push(where + '"blank" must be one character found once');
      if (!s.en || !/^[。！？]$/.test(s.end || '')) bad.push(where + 'needs "en" and "end"');
      han(text).forEach(function (c) { if (!sheets.chars[c] || !levels(sheets)[c]) bad.push(where + c + ' is not in levels 1 to 5'); });
    });
    return bad;
  }

  var weekOf = function (date) { return Math.floor((Date.parse(date) - Date.parse(START)) / 6048e5); };
  var mondayOf = function (n) { var d = new Date(Date.parse(START) + n * 6048e5); return d.toISOString().slice(0, 10); };
  var turn = function (a, n) { var k = a.length ? ((n % a.length) + a.length) % a.length : 0; return a.slice(k).concat(a.slice(0, k)); };

  // what goes on week n for a child. state = HZReview.status(child record)
  function plan(content, sheets, child, state, n, offset) {
    var usable = content.families.map(function (f) { return { fam: f, cut: forLevel(sheets, f, child.level) }; })
      .filter(function (u) { return u.cut.does.length >= 2; });
    var u = turn(usable, n + (offset || 0))[0];
    var monday = mondayOf(n), forgot = {};   // forgotten characters come first; the rest take turns
    state.forEach(function (c) { if (c.last === 'forgot') forgot[c.ch] = 1; });
    var score = function (s) { return forgot[s.blank] || 0; };
    var pool = turn(content.sentences.filter(function (s) { return known(sheets, s.parts.join(''), child.level); }), n * 5 + (offset || 0))
      .map(function (s, i) { return [s, i]; }).sort(function (a, b) { return score(b[0]) - score(a[0]) || a[1] - b[1]; }).map(function (p) { return p[0]; });
    var fill = [];
    pool.forEach(function (s) { if (fill.length < 3 && !fill.some(function (f) { return f.blank === s.blank; })) fill.push(s); });
    var order = pool.filter(function (s) { return fill.indexOf(s) < 0; }).slice(0, 2);
    var does = turn(u.cut.does, Math.floor(n / usable.length)).slice(0, 4);
    var words = turn(u.cut.does.map(function (x) { return x[2]; }), n).filter(function (w) { return known(sheets, w, child.level); });
    var tested = does.map(function (x) { return x[0]; })
      .concat(u.cut.sounds ? u.cut.sounds.sentences.map(function (s) { return s[1]; }) : [], fill.map(function (s) { return s.blank; }));
    return { week: n, monday: monday, fam: u.fam, does: does, sounds: u.cut.sounds, find: u.cut.find, fill: fill, order: order,
      own: words[0] || does[0][0], tested: tested.filter(function (c, i) { return tested.indexOf(c) === i; }) };
  }

  function glyph(sheets, ch, size, strong) {
    var s = sheets.chars[ch].strokes;
    return '<svg width="' + size + 'in" height="' + size + 'in" viewBox="0 0 1024 1024"><g transform="translate(0 900) scale(1 -1)">' +
      s.map(function (d, i) { return '<path d="' + d + '" fill="' + (strong == null || i < strong ? '#111' : '#bdbdbd') + '"/>'; }).join('') + '</g></svg>';
  }
  var boxes = function (n, cls) { return '<div class="wk-boxes ' + (cls || '') + '">' + new Array(n + 1).join('<i></i>') + '</div>'; };
  var head = function (p, who, side) {
    return '<header><span>Learning Kangaroo · 每周复习 ' + p.monday + ' · ' + who + ' · ' + side + '</span><span>Name ______________</span></header>';
  };

  function front(sheets, p, who) {
    var f = p.fam, g = function (c, size, strong) { return glyph(sheets, c, size, strong); }, py = function (c) { return sheets.chars[c].py; };
    var bank = p.sounds ? turn(p.sounds.chars, 1) : [];
    return '<section class="wk">' + head(p, who, 'front') +
      '<div class="hero">' + g(f.part === '口' || sheets.chars[f.part] ? f.part : p.does[0][0], 1, sheets.chars[f.part] ? null : f.strokes) +
      '<div><b>' + f.part + ' ' + f.py + ' = ' + f.en + '（' + f.zh + '）</b>' + (f.tip ? '<p>' + f.tip + '</p>' : '') + '</div></div>' +
      '<h2>① ' + f.does.title + '</h2>' + p.does.map(function (x) {
        return '<div class="row">' + g(x[0], 1, f.strokes) + '<div class="say"><b>' + py(x[0]) + '</b><br>' + x[1] + '<br>' + x[2] + '</div>' + boxes(4) + '</div>';
      }).join('') +
      (p.sounds ? '<h2>② ' + p.sounds.title + '：选一个字，写进格子</h2><div class="bank">' + bank.map(function (x) {
        return '<div>' + g(x[0], 0.62, f.strokes) + '<span>' + py(x[0]) + '<br>' + x[1] + '</span></div>';
      }).join('') + '</div><div class="lines">' + p.sounds.sentences.map(function (s, i) {
        return '<div>' + (i + 1) + '. ' + s[0].replace('□', '<span class="blank"></span>') + '</div>';
      }).join('') + '</div>' : '') +
      (p.sounds ? '' : '<h2>② 写词语 Write the words</h2><div class="pairs">' + p.does.map(function (x) {
        return '<div><span>' + Array.from(x[2]).map(py).join(' ') + '</span>' + boxes(Array.from(x[2]).length, 'small') + '</div>';
      }).join('') + '</div>') +
      '<h2>③ 有 ' + f.part + ' 的字，圈起来。 Circle the ones with ' + f.part + '.</h2>' +
      '<div class="find">' + p.find.map(function (c) { return g(c, 0.72); }).join('') + '</div></section>';
  }

  function back(sheets, p, who) {
    var py = function (c) { return sheets.chars[c].py; };
    return '<section class="wk">' + head(p, who, 'back') +
      '<h2>④ 填一填 Fill in the missing character</h2>' + p.fill.map(function (s) {
        return '<div class="fill">' + s.parts.join('').replace(s.blank, '<span class="blank"></span>') + s.end + '<small>' + py(s.blank) + ' · ' + s.en + '</small></div>';
      }).join('') +
      '<h2>⑤ 排一排 Put the words in order and write the sentence</h2>' + p.order.map(function (s) {
        var mixed = turn(s.parts.slice().reverse(), 1);
        if (mixed.join() === s.parts.join()) mixed = turn(mixed, 1);
        return '<div class="tiles">' + mixed.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '<small>' + s.en + '</small></div>' +
          boxes(Math.min(10, han(s.parts.join('')).length + 1), 'small');
      }).join('') +
      '<h2>⑥ 自己写一句话，用上「' + p.own + '」 Write your own sentence</h2>' + boxes(10, 'small') + boxes(10, 'small') +
      '<p>画一画你的句子。 Draw it.</p><div class="draw"></div></section>';
  }

  var api = { START: START, levels: levels, forLevel: forLevel, checkFamily: checkFamily, checkSentences: checkSentences,
    weekOf: weekOf, mondayOf: mondayOf, plan: plan, front: front, back: back, glyph: glyph };
  root.HZWeekly = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
