// sheet.html: the worksheet page. An animated stroke order on screen, and the two sides of the printable sheet.
// ?ch=两 opens a character, ?code=HZ1-01 a sheet, and &view=print shows just the sheet's two pages.
// The components (print two-sided, draw on the sheet, timer, flag) follow Learning Kangaroo sheet.html.
// Data: data/sheets.js (made by tools/build_sheets.js). Pages: js/sheet-draw.js.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = window.HZ_SHEETS, Draw = window.HZDraw;

  window.logError = function (msg, err) {
    $('errors').hidden = false;
    $('errors').textContent += msg + (err ? ': ' + (err.message || err) : '') + '\n';
  };
  if (!data || !Draw) { window.logError('没有资料 (data/sheets.js 或 js/sheet-draw.js)'); return; }

  const get = (k, d) => { try { const v = localStorage.getItem('zhbh.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem('zhbh.' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };

  const S = { level: data.levels[0].id, sheet: null, ch: '', script: get('script', 'simplified') };
  // the same setting as the game (zhbh.script): simplified unless traditional is chosen
  const cdata = ch => (S.script === 'traditional' && data.trad && data.trad[ch]) || data.chars[ch];
  const glyph = ch => (cdata(ch) && cdata(ch).ch) || ch;
  const levelOf = ch => data.levels.find(l => l.chars.includes(ch));

  // ---------- read aloud: Mandarin, never a Cantonese voice ----------
  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      const vs = speechSynthesis.getVoices();
      const v = window.Site.voice(vs);
      u.lang = v ? v.lang : 'zh-CN'; u.rate = 0.7;
      if (v) u.voice = v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { window.logError('朗读出错', e); }
  }

  // ---------- the animation ----------
  // Each stroke: its outline is the clip, and a very wide line along its middle is drawn through it.
  const SPEEDS = { slow: 450, normal: 850, fast: 1700 };   // units a second (the box is 1024 units)
  const WIDTH = 200, PAUSE = 0.35;
  const A = { c: null, i: 0, t: 0, playing: false, stopAfter: null, wait: 0, last: 0, lines: [], lens: [], speed: get('sheetSpeed', 'normal') };

  const lengths = pts => pts.reduce((a, p, i) => { a.push(i ? a[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0); return a; }, []);
  function pointAt(pts, t) {
    const l = lengths(pts), want = l[l.length - 1] * t;
    const k = Math.max(1, l.findIndex(x => x >= want));
    const part = (want - l[k - 1]) / (l[k] - l[k - 1] || 1);
    return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * part, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * part];
  }
  function lead(median) {   // start a little early, so the round end of the stroke is covered
    const [a, b] = median, d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = WIDTH / 2 / d;
    return [[a[0] - (b[0] - a[0]) * k, a[1] - (b[1] - a[1]) * k], ...median];
  }

  function buildBoard() {
    const c = A.c, grid = 'stroke="#ff9e8a" stroke-width="4" stroke-dasharray="18 14" fill="none"';
    let o = '<rect x="6" y="6" width="1012" height="1012" rx="18" fill="#fffdf7" stroke="#ff9e8a" stroke-width="8"/>'
      + `<path d="M512 12V1012M12 512H1012" ${grid}/><path d="M12 12L1012 1012M1012 12L12 1012" ${grid} opacity="0.45"/>`
      + '<g transform="translate(0 900) scale(1 -1)">'
      + c.strokes.map(d => `<path d="${d}" fill="#e8e1d0"/>`).join('')
      + '<defs>' + c.strokes.map((d, i) => `<clipPath id="clip${i}"><path d="${d}"/></clipPath>`).join('') + '</defs>';
    A.lens = [];
    c.medians.forEach((m, i) => {
      const pts = lead(m), l = lengths(pts);
      A.lens.push(l[l.length - 1]);
      o += `<path class="st" d="M${pts.map(p => p.join(' ')).join('L')}" clip-path="url(#clip${i})" fill="none" stroke-width="${WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`;
    });
    o += '<circle id="tipDot" r="24" fill="#ffe58f" stroke="#3b3248" stroke-width="8"/></g>';
    $('board').innerHTML = o;
    A.lines = Array.from($('board').querySelectorAll('.st'));
    $('strokes').innerHTML = c.names.map((n, i) => `<li><button type="button" data-i="${i}"><b>${i + 1}</b> ${n}</button></li>`).join('');
  }

  function paint() {
    const n = A.c.strokes.length;
    A.lines.forEach((el, k) => {
      const done = k < A.i, now = k === A.i && A.t > 0;
      el.style.visibility = done || now ? 'visible' : 'hidden';
      el.style.stroke = done ? '#3b3248' : '#e0604a';
      el.style.strokeDasharray = now ? `${A.lens[k]} ${A.lens[k] + WIDTH * 2}` : 'none';
      el.style.strokeDashoffset = now ? String(A.lens[k] * (1 - A.t)) : '0';
    });
    const dot = $('tipDot');
    if (A.i < n && A.t > 0) {
      const p = pointAt(A.c.medians[A.i], A.t);
      dot.setAttribute('cx', p[0]); dot.setAttribute('cy', p[1]); dot.style.visibility = 'visible';
    } else dot.style.visibility = 'hidden';
    $('now').textContent = A.i >= n ? `写完了！一共 ${n} 笔` : `${A.playing || A.t > 0 ? '第' : '下一笔：第'} ${A.i + 1} 笔 · ${A.c.names[A.i]}`;
    $('strokes').querySelectorAll('button').forEach((b, k) => b.className = k < A.i ? 'done' : k === A.i ? 'on' : '');
    $('play').textContent = A.playing ? '⏸ 暂停' : '▶ 笔顺';
  }

  function tick(time) {
    const dt = Math.min(0.05, (time - A.last) / 1000 || 0);
    A.last = time;
    if (!A.playing) return;
    if (A.wait > 0) A.wait -= dt;
    else {
      A.t += dt / Math.max(0.3, A.lens[A.i] / SPEEDS[A.speed]);
      if (A.t >= 1) {
        A.t = 0; A.wait = PAUSE;
        const finished = A.i++;
        if (A.i >= A.c.strokes.length || A.stopAfter === finished) A.playing = false;
      }
      paint();
    }
    if (A.playing) requestAnimationFrame(tick); else paint();
  }
  function run() {
    if (A.playing) return;
    A.playing = true; A.wait = 0;
    requestAnimationFrame(time => { A.last = time; tick(time); });
    paint();
  }
  const stop = () => { A.playing = false; };
  function play() {
    if (A.playing) { stop(); paint(); return; }
    if (A.i >= A.c.strokes.length) { A.i = 0; A.t = 0; }
    A.stopAfter = null; run();
  }
  function one(k) {   // draw just stroke k, and say its name
    stop();
    A.i = k; A.t = 0; A.stopAfter = k;
    speak(A.c.names[k]);
    requestAnimationFrame(run);   // lets the old loop end before a new one starts
  }
  function back() {
    stop();
    if (A.t > 0) A.t = 0; else A.i = Math.max(0, A.i - 1);
    paint();
  }

  // ---------- the sheet ----------
  const cache = {};
  const sheetsFor = id => cache[id + '|' + S.script] || (cache[id + '|' + S.script] = Draw.sheetsOf(data, id, S.script));
  const sheets = () => sheetsFor(S.level);
  const inks = [];
  function drawSheet() {
    const s = sheets()[S.sheet];
    [1, 2].forEach(n => {
      const host = $('p' + n);
      const old = host.querySelector('svg');
      if (old) old.remove();
      host.insertAdjacentHTML('afterbegin', Draw.page(data, s, n));
    });
    inks.forEach(i => i.clear());
    $('sub').textContent = `#LK-${s.code} · ${s.title}`;
    if (window.AppNotes) AppNotes.setContext({ item: S.ch, label: `#LK-${s.code} · ${S.ch}` });
  }
  function fillPrintArea(list) {
    let area = $('printArea');
    if (!area) { area = document.createElement('div'); area.id = 'printArea'; document.body.append(area); }
    const flip = $('flip').value;
    area.innerHTML = Draw.pages(data, list).map((svg, i) => `<div class="print-sheet${flip === 'short' && i % 2 ? ' rot180' : ''}">${svg}</div>`).join('');
  }
  let printing = null;   // what a print button asked for; else the browser's own Print gets the sheet on screen
  window.addEventListener('beforeprint', () => {
    if (!document.body.classList.contains('print-view') && S.sheet !== null) fillPrintArea(printing || [sheets()[S.sheet]]);
  });
  window.addEventListener('afterprint', () => { printing = null; });
  function printPages(list) {
    printing = list;
    fillPrintArea(list);
    setTimeout(() => window.print(), 100);
  }

  // ---------- choosing ----------
  function renderPicker() {
    $('levels').innerHTML = data.levels.map(l => `<button class="btn${l.id === S.level ? '' : ' quiet'}" data-level="${l.id}" type="button">${Draw.label(l.id)} · ${l.name}</button>`).join('');
    const chars = [...data.levels.find(l => l.id === S.level).chars];
    const here = sheets()[S.sheet].chars;
    $('chars').innerHTML = chars.map(ch => `<button type="button" data-ch="${ch}" class="${ch === S.ch ? 'on' : ''}${here.includes(ch) ? ' here' : ''}">${glyph(ch)}</button>`).join('');
    $('scripts').querySelectorAll('[data-script]').forEach(b => b.classList.toggle('on', b.dataset.script === S.script));
    // the list scrolls in its own box: bring the character into view without moving the page
    const box = $('chars'), on = box.querySelector('.on');
    if (on && (on.offsetTop < box.scrollTop || on.offsetTop + on.offsetHeight > box.scrollTop + box.clientHeight)) box.scrollTop = on.offsetTop - box.clientHeight / 2;
  }
  function select(ch, keepSheet, levelId) {
    const level = data.levels.find(l => l.id === levelId) || levelOf(ch), c = cdata(ch);
    if (!level || !c) return;
    const changed = level.id !== S.level || S.sheet === null;
    const sheet = sheetsFor(level.id).findIndex(s => s.chars.includes(ch));
    const newSheet = changed || sheet !== S.sheet;
    S.level = level.id; S.ch = ch; S.sheet = sheet;
    stop();
    A.c = c; A.i = 0; A.t = 0; A.stopAfter = null;
    buildBoard();
    $('py').textContent = `${glyph(ch)}　${c.py}`;
    $('meta').textContent = `部首 ${c.rad} · ${c.strokes.length} 画 · ${c.struct}结构${c.words.length ? ' · 组词 ' + c.words.join('、') : ''}`;
    $('tip').textContent = c.tip ? `写法：${c.tip}` : '';
    // the longer story behind the word (data/blurbs.json), when there is one
    const bl = window.BLURBS && window.BLURBS.chars[ch];
    $('story').hidden = !bl;
    $('story').innerHTML = bl ? `<b>${bl.kind === 'everyday' ? '小故事' : '故事'}</b>　${bl.story}${bl.source ? `<small>出处：${bl.source}</small>` : ''}` : '';
    renderPicker();
    if (newSheet && !keepSheet) drawSheet();
    else if (window.AppNotes) AppNotes.setContext({ item: ch, label: `#LK-${sheets()[sheet].code} · ${ch}` });
    try { history.replaceState(null, '', '?ch=' + encodeURIComponent(ch)); } catch (e) { /* opened from a file */ }
    paint();
    requestAnimationFrame(run);
  }
  const turn = d => { const list = sheets(); select(list[(S.sheet + d + list.length) % list.length].chars[0], false, S.level); };

  // ---------- timer (screen only) ----------
  (function () {
    const LIMIT_MIN = 5, btn = $('timerBtn'), txt = $('timerTxt'), label = `⏱ Start a ${LIMIT_MIN}-minute timer`;
    let left = 0, timer = null;
    const show = () => { const m = Math.floor(left / 60), s = left % 60; txt.textContent = 'Time left ' + m + ':' + (s < 10 ? '0' : '') + s; };
    btn.addEventListener('click', () => {
      if (timer) { clearInterval(timer); timer = null; btn.textContent = label; txt.textContent = ''; return; }
      left = LIMIT_MIN * 60; show(); btn.textContent = '⏱ Stop the timer';
      timer = setInterval(() => {
        left -= 1; show();
        if (left <= 0) { clearInterval(timer); timer = null; txt.textContent = 'Time is up. Finish the character you are on.'; btn.textContent = label; }
      }, 1000);
    });
  })();

  // ---------- wiring ----------
  $('levels').addEventListener('click', e => {
    const b = e.target.closest('[data-level]'); if (!b) return;
    const level = data.levels.find(l => String(l.id) === b.dataset.level);
    select([...level.chars][0], false, level.id);
  });
  $('chars').addEventListener('click', e => { const b = e.target.closest('[data-ch]'); if (b) select(b.dataset.ch, false, S.level); });
  // simplified or traditional: the whole worksheet changes (its sheets, titles and printed pages)
  $('scripts').addEventListener('click', e => {
    const b = e.target.closest('[data-script]'); if (!b || b.dataset.script === S.script) return;
    S.script = b.dataset.script; set('script', S.script);
    S.sheet = null;   // a different script has its own rows, so the sheet is found again
    select(S.ch || [...data.levels[0].chars][0], false, S.level);
  });
  document.querySelector('.two').addEventListener('click', e => {
    const g = e.target.closest('g[data-ch]'); if (!g) return;
    select(g.dataset.ch, true, S.level);
    document.querySelector('.anim').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('play').addEventListener('click', play);
  $('board').addEventListener('click', () => { stop(); A.i = 0; A.t = 0; A.stopAfter = null; paint(); requestAnimationFrame(run); });
  $('back').addEventListener('click', back);
  $('step').addEventListener('click', () => one(A.i >= A.c.strokes.length ? 0 : A.i));
  $('strokes').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) one(+b.dataset.i); });
  $('say').addEventListener('click', () => speak(S.ch));
  const markSpeed = () => $('speed').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === A.speed));
  $('speed').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; A.speed = b.dataset.v; set('sheetSpeed', A.speed); markSpeed(); });
  $('prev').addEventListener('click', () => turn(-1));
  $('next').addEventListener('click', () => turn(1));
  $('print').addEventListener('click', () => printPages([sheets()[S.sheet]]));
  $('printLevel').addEventListener('click', () => printPages(sheets()));
  $('printAll').addEventListener('click', () => printPages(data.levels.flatMap(l => sheetsFor(l.id))));
  // the other layout: the school practice page, with this sheet's (or the level's) characters in the sheet's script
  const otherUrl = (list, title) => {
    const chars = list.flatMap(s => s.chars).map(glyph).join('');
    return `practice.html?chars=${encodeURIComponent(chars)}&title=${encodeURIComponent(title)}&script=${S.script}`;
  };
  $('printOther').addEventListener('click', () => { const s = sheets()[S.sheet]; window.open(otherUrl([s], s.title), '_blank'); });
  $('printOtherLevel').addEventListener('click', () => { const l = data.levels.find(x => x.id === S.level); window.open(otherUrl(sheets(), `${Draw.label(S.level)} · ${l.name}`), '_blank'); });
  // options for the printed pages: the English line (off) and the 25% ghost in empty boxes (off)
  Draw.options.english = !!get('optEnglish', false);
  Draw.options.ghost = !!get('optGhost', false);
  $('optEnglish').checked = Draw.options.english;
  $('optGhost').checked = Draw.options.ghost;
  const optChange = (key, id) => $(id).addEventListener('change', e => {
    Draw.options[key] = e.target.checked; set(id === 'optEnglish' ? 'optEnglish' : 'optGhost', e.target.checked);
    drawSheet();
  });
  optChange('english', 'optEnglish');
  optChange('ghost', 'optGhost');
  $('flip').value = get('flip', 'long');
  $('flip').addEventListener('change', e => set('flip', e.target.value));
  // Drawing on the sheet: off by default so taps reach the characters. Strokes are not printed or stored.
  [$('p1'), $('p2')].forEach(h => inks.push(window.LKInk.attach(h)));
  let drawing = false;
  $('draw').addEventListener('click', e => {
    drawing = !drawing;
    inks.forEach(i => i.setActive(drawing));
    e.currentTarget.setAttribute('aria-pressed', String(drawing));
    e.currentTarget.textContent = drawing ? '✓ Done drawing' : '✏️ Draw';
  });
  $('clearDraw').addEventListener('click', () => inks.forEach(i => i.clear()));
  $('reasons').innerHTML = ['笔顺不对', '拼音不对', '字词或句子不合适', '印出来不清楚'].map(t => `<button class="tag" type="button">${t}</button>`).join('');
  $('reasons').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !window.AppNotes) return;
    const box = $('flagText');
    AppNotes.add(`${b.textContent} ${box.value}`.trim());
    box.value = '';
  });
  $('flagSave').addEventListener('click', () => {
    if (window.AppNotes) AppNotes.add($('flagText').value);
    $('flagText').value = '';
  });

  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  if (code) S.script = /-T$/.test(code) ? 'traditional' : 'simplified';   // the code says which script the sheet is in
  Object.keys(cache).forEach(k => delete cache[k]);
  const wanted = data.levels.flatMap(l => sheetsFor(l.id).map(s => ({ level: l.id, sheet: s }))).find(x => x.sheet.code === code);
  if (params.get('view') === 'print') {   // just the two pages: to print, or to show inside another page
    document.body.classList.add('print-view');
    fillPrintArea([(wanted || { sheet: sheetsFor(data.levels[0].id)[0] }).sheet]);
    return;
  }
  markSpeed();
  const asked = params.get('ch');
  if (wanted) select(wanted.sheet.chars[0], false, wanted.level);
  else select(asked && data.chars[asked] ? asked : '两');
})();
