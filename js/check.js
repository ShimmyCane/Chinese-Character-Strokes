'use strict';
(() => {
  const SKILLS = [
    { id: 'listen', icon: '👂', zh: '听', en: 'Listening' }, { id: 'speak', icon: '🗣️', zh: '说', en: 'Speaking' },
    { id: 'read', icon: '👀', zh: '读', en: 'Reading' }, { id: 'write', icon: '✏️', zh: '写', en: 'Writing' }
  ];
  const $ = (id) => document.getElementById(id);
  // errors go to the site's own panel (⚙️ 顯示錯誤)
  const logError = (what) => window.logError(what);

  // saved state: { start, voice, kids: {a|b|m|t: {skill: {level, missed:[], date, start}}} }
  const KEY = 'chinese-check.v1';
  let save = { start: 1, voice: 'device', kids: {} };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { logError('saved data could not be read'); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { logError('storage is blocked: results last until the page closes'); } };

  // results saved before there were two children belong to "a"
  if (save.done) { save.kids = { a: save.done }; delete save.done; }
  const done = () => { const c = window.AbilityMap.child; return save.kids[c] || (save.kids[c] = {}); };

  // ---- sound ----
  const hasTTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const zhVoice = () => (hasTTS ? window.Site.voice(speechSynthesis.getVoices()) : null);
  function say(text) {
    if (!hasTTS || save.voice !== 'device') return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = zhVoice();
    u.lang = v ? v.lang : 'zh-CN'; u.rate = 0.8; if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  let ctx;
  function tick() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = ctx || new AC(); ctx.resume();
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.value = 660; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.16);
  }

  // ---- small DOM helper ----
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === 'onclick') n.addEventListener('click', v); else if (v !== null && v !== false) n.setAttribute(k, v);
    });
    n.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
    return n;
  }
  const btn = (label, cls, fn) => el('button', { type: 'button', class: 'btn ' + cls, onclick: () => { tick(); fn(); } }, label);
  function picture(c) {
    if (c.at) return el('span', { class: 'place at-' + c.at }, el('span', { class: 'box' }), el('span', { class: 'it' }, c.p));
    return el('span', { class: 'pic' + (c.m ? ' m-' + c.m : '') }, c.p);
  }
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const show = (...nodes) => { window.AbilityMap.toggle(null); $('app').classList.remove('wide'); $('app').replaceChildren(...nodes.filter(Boolean)); window.scrollTo(0, 0); };

  // ---- the climb ----
  let run = null; // { skill, stage, i, marks:[[item, score]], history:[], only: one circle from the map }
  let recorder = null;
  const PASS = 2; // of 3 in a stage
  const itemName = (it) => it.say || it.text || it.ch || it.ask;

  function home() {
    if (!window.Lesson.canLeave()) return;
    stopRecording(); run = null;
    const cards = SKILLS.map((s) => {
      const d = done()[s.id];
      const stars = window.AbilityMap.canDo(s.id);
      return el('button', { type: 'button', class: 'card k-' + s.id, onclick: () => { tick(); begin(s.id); } },
        el('span', { class: 'badge' }, s.icon), el('span', { class: 'zh' }, s.zh), el('span', { class: 'small' }, d ? s.en + ' ✓' : s.en),
        el('span', { class: 'stars', 'aria-label': stars + ' of 5 can do' }, ...[0, 1, 2, 3, 4].map((i) => el('i', { class: i < stars ? 'on' : null }, '★'))));
    });
    show(window.Art.scene(window.AbilityMap.emoji), el('h1', {}, '中文小测'),
      el('p', { class: 'small' }, 'A grown-up sits beside the child. One part at a time; stop whenever it stops being fun.'),
      el('div', { class: 'skills' }, ...cards),
      btn('🗺️ 能力地图 Ability map', 'go', openMap),
      btn('🎙️ 说一说 Talk (record)', 'say', () => talk(0)),
      btn('📼 上课 Lesson (record it all)', 'say', () => window.Lesson.open({ el, btn, show, home, logError })),
      Object.keys(done()).length ? btn('📋 看结果 Results', 'mid', results) : null);
    window.AbilityMap.toggle(home);
  }
  const mapHelpers = () => ({ el, btn, show, home, skills: SKILLS, ask: askStage });
  function openMap() { stopRecording(); run = null; window.AbilityMap.open(mapHelpers()); }
  // one circle from the map: its three questions, with no climbing
  function askStage(skill, stage) {
    run = { skill, stage, i: 0, marks: [], history: [], only: true };
    ask();
  }
  function begin(skill) {
    run = { skill, stage: save.start - 1, i: 0, marks: [], history: [] };
    ask();
  }
  const current = () => window.ITEMS[run.skill][run.stage][run.i];

  function answer(score) { // 1 yes, 0.5 nearly, 0 not yet
    stopRecording();
    const entry = window.AbilityMap.add(run.skill, run.stage, score, 'check', itemName(current()));
    run.history.push({ stage: run.stage, i: run.i, n: run.marks.length, entry });
    run.marks.push({ stage: run.stage, item: itemName(current()), score });
    run.i += 1;
    if (run.i < window.ITEMS[run.skill][run.stage].length) return ask();
    if (run.only) { run = null; return window.AbilityMap.redraw(); }
    const got = run.marks.filter((m) => m.stage === run.stage).reduce((a, m) => a + m.score, 0);
    const top = window.ITEMS[run.skill].length - 1;
    const tested = (s) => run.marks.some((m) => m.stage === s);
    let next = null;
    if (got >= PASS) { if (run.stage < top && !tested(run.stage + 1)) next = run.stage + 1; }
    else if (run.stage > 0 && !tested(run.stage - 1)) next = run.stage - 1; // missed the first stage tried: go easier
    if (next !== null) { run.stage = next; run.i = 0; return ask(); }
    finish();
  }
  function back() {
    const last = run.history.pop();
    if (!last) return run.only ? openMap() : home();
    window.AbilityMap.remove(last.entry);
    run.stage = last.stage; run.i = last.i; run.marks.length = last.n;
    ask();
  }
  function finish() {
    const passed = [];
    for (let s = 0; s < window.ITEMS[run.skill].length; s++) {
      const got = run.marks.filter((m) => m.stage === s).reduce((a, m) => a + m.score, 0);
      if (got >= PASS) passed.push(s + 1);
    }
    done()[run.skill] = {
      level: passed.length ? Math.max(...passed) : 0, start: save.start,
      missed: run.marks.filter((m) => m.score < 1).map((m) => m.item + (m.score ? ' (nearly)' : '')),
      date: new Date().toISOString().slice(0, 10)
    };
    store(); run = null;
    show(window.Art.cheer(window.AbilityMap.emoji), el('h1', {}, '做完了！'),
      btn('🏠 回去 Back', 'go', home), btn('📋 Results', 'mid', results));
  }

  function frame(...body) {
    const dots = window.ITEMS[run.skill][run.stage].map((_, k) => el('i', { class: k <= run.i ? 'on' : null }));
    const s = SKILLS.find((x) => x.id === run.skill);
    show(el('div', { class: 'qhead k-' + s.id }, window.Art.head(window.AbilityMap.emoji), el('h2', {}, s.icon + ' ' + s.zh), el('div', { class: 'dots' }, ...dots)), ...body,
      el('div', {}, btn('↩︎', '', back), btn('🏠', '', home)));
  }
  // with no device voice, the grown-up reads the words
  const reader = (text) => (save.voice !== 'device' || !hasTTS) ? el('details', { class: 'adult' }, el('summary', {}, '大人读 (grown-up reads aloud)'), text) : null;

  function ask() {
    const it = current();
    if (run.skill === 'listen') {
      const right = it.c[0];
      const cards = shuffle(it.c.slice()).map((c) => el('button', { type: 'button', class: 'card', onclick: () => { tick(); answer(c === right ? 1 : 0); } }, picture(c)));
      frame(btn('🔊 再听一次', 'say', () => say(it.say)), reader(it.say), el('div', { class: 'choices' }, ...cards), btn('🤷 不知道', '', () => answer(0)));
      say(it.say);
    } else if (run.skill === 'read') {
      const right = it.c[0];
      const cards = shuffle(it.c.slice()).map((c) => el('button', { type: 'button', class: 'card', onclick: () => { tick(); answer(c === right ? 1 : 0); } }, el('span', { class: 'pic' }, c)));
      frame(el('div', { class: 'stagebox text' }, it.text), el('div', { class: 'choices' }, ...cards), btn('🤷 不知道', '', () => answer(0)));
    } else if (run.skill === 'speak') {
      frame(el('div', { class: 'stagebox' }, picture(it.show)), btn('🔊 ' + it.ask, 'say', () => say(it.ask)), recorderBox(),
        el('div', { class: 'adult' }, el('div', {}, '大人打分 (grown-up marks). Hoped for: ' + it.hope),
          btn('✓ 会', 'go', () => answer(1)), btn('🙂 差一点', 'mid', () => answer(0.5)), btn('○ 还不会', 'no', () => answer(0))));
      say(it.ask);
    } else writeItem(it);
  }

  function writeItem(it) {
    const stage = run.stage;
    const pad = el('div', { id: 'pad' });
    frame(el('p', {}, stage < 2 ? '照着写 (trace)' : '自己写 (write it)'), btn('🔊 听一听', 'say', () => say(it.ch)), reader(it.ch), pad,
      stage < 2 ? null : el('p', { class: 'small' }, 'Show the child the word aloud only. A hint appears after three misses.'),
      btn('🤷 不会', '', () => answer(0)));
    say(it.ch);
    if (!window.HanziWriter || !window.CHECK_STROKES || !window.CHECK_STROKES[it.ch]) { logError('no stroke data for ' + it.ch); return; }
    const writer = window.HanziWriter.create(pad, it.ch, {
      width: 274, height: 274, padding: 16, showCharacter: false, showOutline: stage < 2, drawingWidth: 22,
      charDataLoader: (c) => window.CHECK_STROKES[c], strokeColor: '#3b3350', drawingColor: '#7a63c9'
    });
    const mine = run.marks.length;
    writer.quiz({
      showHintAfterMisses: 3,
      onComplete: ({ totalMistakes }) => setTimeout(() => {
        // ignore if the child already left this item
        if (run && run.skill === 'write' && run.marks.length === mine && pad.isConnected) answer(totalMistakes <= 2 ? 1 : totalMistakes <= 5 ? 0.5 : 0);
      }, 700)
    });
  }

  // ---- record and play back (memory only, never saved) ----
  function stopRecording() {
    if (recorder && recorder.state === 'recording') recorder.stop();
    recorder = null;
  }
  // with a `name`, the take can also be saved as a file by the grown-up
  function recorderBox(name) {
    if (!(navigator.mediaDevices && window.MediaRecorder)) return el('p', { class: 'small' }, 'Recording is not available in this browser.');
    const player = el('audio', { controls: '', hidden: '' });
    const saveLink = el('a', { class: 'btn go', hidden: '' }, '💾 Save this recording');
    const b = btn('🎙️ 录音', '', async () => {
      if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
      b.disabled = true; // no second start while the permission question is open
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!b.isConnected) { stream.getTracks().forEach((t) => t.stop()); return; }
        const parts = [];
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const type = (parts[0] && parts[0].type) || '';
          player.src = URL.createObjectURL(new Blob(parts, { type })); player.hidden = false;
          if (name) {
            const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
            saveLink.href = player.src; saveLink.download = `${name}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`; saveLink.hidden = false;
          }
          b.textContent = '🎙️ 录音';
        };
        recorder.start(); b.textContent = '⏹️ 停';
      } catch (e) { logError('microphone: ' + e.message); b.textContent = '🎙️ (no microphone)'; }
      b.disabled = false;
    });
    return el('div', {}, b, el('br'), player, el('br'), saveLink);
  }

  // ---- talk: open tasks, raw audio only ----
  function talk(n) {
    stopRecording(); run = null;
    const t = window.TALK[n];
    show(el('h2', {}, t.title), el('div', { class: 'stagebox talk' }, t.show),
      btn('🔊 ' + t.ask, 'say', () => say(t.ask)), recorderBox('talk-' + t.id),
      el('div', { class: 'adult' }, t.help),
      el('p', { class: 'small' }, 'Save before moving on. A recording that is not saved is gone. Saved files stay on this device until you send them; never put one in a repo.'),
      el('div', {}, n > 0 ? btn('⬅️', '', () => talk(n - 1)) : null, btn('🏠', '', home),
        n < window.TALK.length - 1 ? btn('➡️', 'go', () => talk(n + 1)) : null));
  }

  // ---- results ----
  function report() {
    return ['Chinese check ' + window.Site.version + ', ' + window.AbilityMap.emoji].concat(SKILLS.map((s) => {
      const d = done()[s.id];
      return d ? `${s.en}: stage ${d.level} of 5 (started at ${d.start}, ${d.date}). Missed: ${d.missed.join(', ') || 'none'}` : `${s.en}: not done`;
    })).join('\n');
  }
  function results() {
    stopRecording(); run = null;
    const rows = SKILLS.map((s) => {
      const d = done()[s.id];
      return el('tr', {}, el('th', {}, s.icon + ' ' + s.en),
        el('td', {}, d ? (d.level ? '⭐'.repeat(d.level) + ' stage ' + d.level : 'before stage 1') : 'not done'),
        el('td', {}, d ? d.missed.join('、') || 'none' : ''));
    });
    const box = el('textarea', { readonly: '', 'aria-label': 'Result text' });
    box.value = report();
    show(el('h1', {}, '📋 结果 · ' + window.AbilityMap.emoji),
      el('table', {}, el('tr', {}, el('th', {}, 'Skill'), el('th', {}, 'Reached'), el('th', {}, 'To practise')), ...rows),
      el('p', { class: 'small' }, 'A first guess from a few questions on one day, not a grade. A stage below the start stage was not tested; if a child passes nothing, start lower.'),
      box, btn('📄 Copy for the tutor', 'go', () => {
        box.select();
        if (navigator.clipboard) navigator.clipboard.writeText(box.value).catch(() => logError('copy failed: select the text by hand'));
      }),
      btn('🗑️ Clear results', 'no', () => { if (confirm('Clear these results? The ability map is kept.')) { save.kids[window.AbilityMap.child] = {}; store(); home(); } }),
      btn('🏠', '', home));
    window.AbilityMap.toggle(results);
  }

  // ---- settings: one section inside the site's ⚙️ ----
  const mk = (tag, attrs, text) => el(tag, attrs, text || '');
  function seg(box, options, key) {
    box.replaceChildren(...options.map(([value, label]) => el('button', {
      type: 'button', class: 'site-btn', 'aria-pressed': String(save[key] === value),
      onclick: () => { save[key] = value; store(); seg(box, options, key); }
    }, label)));
  }
  const startSeg = mk('div', { class: 'seg' }), readSeg = mk('div', { class: 'seg' }), voiceNote = mk('div', { class: 'site-hint' });
  seg(startSeg, [1, 2, 3, 4, 5].map((n) => [n, String(n)]), 'start');
  seg(readSeg, [['device', '🔊 Device'], ['adult', '🧑 I read']], 'voice');
  const mine = el('div', { class: 'site-sec chars' },
    mk('div', { class: 'site-label' }, '小测 Check'), mk('div', { class: 'site-hint' }, 'Start at stage'), startSeg,
    mk('div', { class: 'site-hint' }, 'Who reads the words aloud'), readSeg, voiceNote,
    el('button', { type: 'button', class: 'site-btn', onclick: () => { document.getElementById('siteDrawer').hidden = true; home(); } }, '↺ Start again'),
    mk('div', { class: 'site-hint' }, 'Answers stay on this device. Nothing is sent. A recording is kept only when you save it. A lesson also keeps a backup here until you clear it.'));
  const drawer = document.getElementById('siteDrawer');
  drawer.insertBefore(mine, drawer.children[1]);
  const checkVoice = () => { voiceNote.textContent = zhVoice() ? '' : 'No Mandarin voice found on this device yet. Choose “I read” if it sounds wrong.'; };
  if (hasTTS) speechSynthesis.addEventListener('voiceschanged', checkVoice);
  checkVoice();
  window.AbilityMap.init(mapHelpers());
  home();
})();
