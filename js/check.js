'use strict';
(() => {
  const SKILLS = [
    { id: 'listen', icon: '👂', zh: '听', en: 'Listening' }, { id: 'speak', icon: '🗣️', zh: '说', en: 'Speaking' },
    { id: 'read', icon: '👀', zh: '读', en: 'Reading' }, { id: 'write', icon: '✏️', zh: '写', en: 'Writing' }
  ];
  const $ = (id) => document.getElementById(id);
  // errors go to the site's own panel (⚙️ 顯示錯誤)
  const logError = (what) => window.logError(what);

  // settings: { start, voice }. Answers live in the ability map (js/check-map.js).
  const KEY = 'chinese-check.v1';
  let save = { begin: 1, voice: 'device' };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { logError('saved data could not be read'); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { logError('storage is blocked: settings last until the page closes'); } };

  // ---- sound ----
  const hasTTS = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const zhVoice = () => (hasTTS ? window.Site.voice(speechSynthesis.getVoices()) : null);
  // Some lines are recorded in six takes on one voice (data/voice.js); the rest use the device's voice.
  // `heard` is the take that played on this screen: answers and flags carry it.
  const player = new Audio();
  let take = '', heard = '', queue = [];
  const newTake = () => { take = '6' + 'abcdef'[Math.floor(Math.random() * 6)]; heard = ''; };
  function hush() {
    queue = [];
    player.pause();
    if (hasTTS) speechSynthesis.cancel();
  }
  function say(...texts) {
    if (save.voice !== 'device') return;
    hush();
    queue = texts;
    nextLine();
  }
  function nextLine() {
    const text = queue.shift();
    if (text === undefined) return;
    const id = (window.VOICE_CLIPS || {})[text];
    if (!id) { deviceSay(text); return; }
    heard = heard && heard !== 'device' ? heard : take;
    player.src = `audio/v/${take}/${id}.mp3`;
    player.onended = nextLine;
    player.onerror = () => deviceSay(text);
    player.play().catch((e) => { if (e.name !== 'AbortError') deviceSay(text); });
  }
  function deviceSay(text) {
    if (!hasTTS) return;
    heard = heard || 'device';
    const u = new SpeechSynthesisUtterance(text);
    const v = zhVoice();
    u.lang = v ? v.lang : 'zh-CN'; u.rate = 0.8; if (v) u.voice = v;
    u.onend = nextLine;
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
  let place = null; // what a flag on this screen is about
  const show = (...nodes) => {
    hush(); place = null;
    window.AbilityMap.toggle(null); $('app').classList.remove('wide'); $('app').replaceChildren(...nodes.filter(Boolean));
    ($('app').querySelector('.qnav') || $('app')).append(window.Flag.button(flagged)); window.scrollTo(0, 0);
  };
  function flagged() {
    const h = $('app').querySelector('h1, h2');
    const about = place || { skill: '', level: 0, item: h ? h.textContent : '' };
    return Object.assign({ who: window.AbilityMap.emoji, voice: place ? heard : '' }, about);
  }

  // ---- the adaptive check ----
  // run: { skill, start, now: {g, item}, asked: [{g, item, v, entry}], only: [levels items] for one circle, queue }
  let run = null;
  let recorder = null;
  const itemName = (it) => it.say || it.text || it.ch || it.ask;
  const levelText = (e) => (e ? 'L' + e.level + ' · ' + window.Adapt.name(e.level) : 'not tested');

  function home() {
    if (!window.Lesson.canLeave()) return;
    stopRecording(); run = null;
    const cards = SKILLS.map((s) => {
      const e = window.AbilityMap.estimate(s.id);
      return el('button', { type: 'button', class: 'card k-' + s.id, onclick: () => { tick(); begin(s.id, []); } },
        el('span', { class: 'badge' }, s.icon), el('span', { class: 'zh' }, s.zh), el('span', { class: 'small' }, s.en),
        el('span', { class: 'level' }, levelText(e)));
    });
    const tested = SKILLS.some((s) => window.AbilityMap.estimate(s.id));
    show(window.Art.scene(window.AbilityMap.emoji), el('h1', {}, '中文小测'),
      el('p', { class: 'small' }, 'Ten questions a round, from the basics up: harder after a yes, easier after a no. Do as many rounds as you like.'),
      btn('🎯 测一测 All four skills', 'go', () => begin('listen', ['read', 'speak', 'write'])),
      el('div', { class: 'skills' }, ...cards),
      btn('📅 计划 Plan', 'go', () => window.Plan.open(planHelpers())),
      btn('🔢 认字量 How many characters', 'say', () => { run = null; window.Plan.count(planHelpers()); }),
      btn('🗺️ 能力地图 Ability map', 'go', openMap),
      btn('🎙️ 说一说 Talk (record)', 'say', () => talk(0)),
      btn('📼 上课 Lesson (record it all)', 'say', () => window.Lesson.open({ el, btn, show, home, logError })),
      tested ? btn('📋 看结果 Results', 'mid', results) : null,
      window.CheckSync.note());
    window.AbilityMap.toggle(home);
  }
  const mapHelpers = () => ({ el, btn, show, home, skills: SKILLS, ask: askStage });
  function openMap() { stopRecording(); run = null; window.AbilityMap.open(mapHelpers()); }
  const planHelpers = () => ({ el, btn, show, home, skills: SKILLS, map: openMap });
  const lastAsked = (skill) => (it) => window.AbilityMap.askedAt(skill, itemName(it));
  // one circle from the map: three questions of that level, with no adapting
  function askStage(skill, g) {
    const only = window.ITEMS[skill][g].slice().sort((a, b) => lastAsked(skill)(a) - lastAsked(skill)(b) || Math.random() - 0.5).slice(0, 3);
    run = { skill, asked: [], only, used: new Set(), now: { g, item: only[0] } };
    ask();
  }
  // a round is ten questions. Round 1 starts at the basics; a later round carries on where the last one ended.
  function begin(skill, queue, round, at) {
    run = { skill, queue, round: round || 1, at: at === undefined ? save.begin - 1 : at, asked: [], used: new Set() };
    next();
  }
  const answers = () => run.asked.map((a) => ({ g: a.g, v: a.v }));
  function next() {
    run.now = window.Adapt.pick(window.ITEMS[run.skill], run.at + 1, run.used, lastAsked(run.skill));
    if (!run.now) return finish();
    ask();
  }
  const current = () => run.now.item;

  function answer(score) { // 1 yes, 0.5 nearly, 0 not yet
    stopRecording();
    const { g, item } = run.now;
    const entry = window.AbilityMap.add(run.skill, g, score, 'check', itemName(item), heard);
    run.asked.push({ g, item, v: score, entry });
    run.used.add(item);
    if (run.only) {
      if (run.asked.length < run.only.length) { run.now = { g, item: run.only[run.asked.length] }; return ask(); }
      run = null; return window.AbilityMap.redraw();
    }
    run.at = window.Adapt.step(g, score);
    if (run.asked.length >= window.Adapt.ROUND) return finish();
    next();
  }
  function back() {
    const last = run.asked.pop();
    if (!last) return run.only ? openMap() : home();
    window.AbilityMap.remove(last.entry);
    run.used.delete(last.item);
    run.now = { g: last.g, item: last.item };
    ask();
  }
  function finish() {
    const { skill, at, round } = run;
    const s = SKILLS.find((x) => x.id === skill), queue = run.queue || [];
    const got = run.asked.reduce((a, x) => a + x.v, 0), asked = run.asked.length;
    const highest = run.asked.reduce((a, x) => (x.v === 1 ? Math.max(a, x.g + 1) : a), 0);
    const e = window.AbilityMap.estimate(skill);
    run = null;
    const nextSkill = SKILLS.find((x) => x.id === queue[0]);
    show(window.Art.cheer(window.AbilityMap.emoji), el('h1', {}, `第 ${round} 轮做完了！`),
      el('h2', {}, `${s.icon} ${s.zh} ${levelText(e)}`),
      el('p', { class: 'small' }, `${got} of ${asked} in this round. Highest right: level ${highest || '-'}. Likely between ${e.low} and ${e.high}.`),
      btn(`▶ 第 ${round + 1} 轮 Round ${round + 1} (10 more)`, 'go', () => begin(skill, queue, round + 1, at)),
      nextSkill ? btn(`▶ 下一个 Next: ${nextSkill.icon} ${nextSkill.zh}`, 'go', () => begin(nextSkill.id, queue.slice(1))) : null,
      nextSkill ? null : btn('📅 计划 Plan', 'mid', () => window.Plan.open(planHelpers())),
      btn('🏠 回去 Back', '', home), btn('📋 Results', 'mid', results), window.CheckSync.note());
  }

  function frame(...body) {
    const s = SKILLS.find((x) => x.id === run.skill);
    const count = run.only ? `${run.asked.length + 1} / ${run.only.length}` : `第 ${run.round} 轮`;
    const foot = run.only ? null : el('p', { class: 'roundfoot' }, `第 ${run.asked.length + 1} 题 / 共 ${window.Adapt.ROUND} 题 (question ${run.asked.length + 1} of ${window.Adapt.ROUND})`);
    show(el('div', { class: 'qhead k-' + s.id }, window.Art.head(window.AbilityMap.emoji), el('h2', {}, s.icon + ' ' + s.zh), el('div', { class: 'count' }, count)), ...body,
      el('div', { class: 'qnav' }, btn('↩︎', '', back), btn('🏠', '', home)), foot);
    newTake();
    place = { skill: run.skill, level: run.now.g + 1, item: itemName(run.now.item) };
  }
  // with no device voice, the grown-up reads the words
  const reader = (text) => (save.voice !== 'device' || (!hasTTS && !(window.VOICE_CLIPS || {})[text])) ? el('details', { class: 'adult' }, el('summary', {}, '大人读 (grown-up reads aloud)'), text) : null;

  function ask() {
    const it = current();
    if (run.skill === 'listen') {
      const right = it.c[0];
      const cards = shuffle(it.c.slice()).map((c) => el('button', { type: 'button', class: 'card' + (c.t ? ' words' : ''), onclick: () => { tick(); answer(c === right ? 1 : 0); } }, c.t || picture(c)));
      // written answers can be heard too, so listening is not a reading test
      const aloud = it.c[0].t ? btn('🔊 读一读选项', '', () => say(...cards.map((n) => n.textContent))) : null;
      frame(btn('🔊 再听一次', 'say', () => say(it.say)), reader(it.say), el('div', { class: 'choices' }, ...cards), aloud, btn('🤷 不知道', '', () => answer(0)));
      say(it.say);
    } else if (run.skill === 'read') {
      const right = it.c[0];
      const words = /[\u4e00-\u9fff]/.test(right);
      const cards = shuffle(it.c.slice()).map((c) => el('button', { type: 'button', class: 'card' + (words ? ' words' : ''), onclick: () => { tick(); answer(c === right ? 1 : 0); } }, words ? c : el('span', { class: 'pic' }, c)));
      frame(el('div', { class: 'stagebox text' + (it.text.length > 10 ? ' long' : '') }, it.text), it.q ? el('p', {}, it.q) : null, el('div', { class: 'choices' }, ...cards), btn('🤷 不知道', '', () => answer(0)));
    } else if (run.skill === 'speak') {
      frame(el('div', { class: 'stagebox' }, picture(it.show)), btn('🔊 ' + it.ask, 'say', () => say(it.ask)), recorderBox(),
        el('div', { class: 'adult' }, el('div', {}, '大人打分 (grown-up marks). Hoped for: ' + it.hope),
          btn('✓ 会', 'go', () => answer(1)), btn('🙂 差一点', 'mid', () => answer(0.5)), btn('○ 还不会', 'no', () => answer(0))));
      say(it.ask);
    } else writeItem(it);
  }

  function writeItem(it) {
    const trace = run.now.g < 2;
    const pad = el('div', { id: 'pad' });
    const word = it.cue || it.ch;
    frame(el('p', {}, trace ? '照着写 (trace)' : '自己写 (write it)'), btn('🔊 听一听', 'say', () => say(word)), reader(word), pad,
      trace ? null : el('p', { class: 'small' }, 'Listen for the word. A hint appears after three misses.'),
      btn('🤷 不会', '', () => answer(0)));
    say(word);
    if (!window.HanziWriter || !window.CHECK_STROKES || !window.CHECK_STROKES[it.ch]) { logError('no stroke data for ' + it.ch); return; }
    const writer = window.HanziWriter.create(pad, it.ch, {
      width: 274, height: 274, padding: 16, showCharacter: false, showOutline: trace, drawingWidth: 22,
      charDataLoader: (c) => window.CHECK_STROKES[c], strokeColor: '#3b3350', drawingColor: '#7a63c9'
    });
    const now = run.now;
    writer.quiz({
      showHintAfterMisses: 3,
      onComplete: ({ totalMistakes }) => setTimeout(() => {
        // ignore if the child already left this item
        if (run && run.now === now && pad.isConnected) answer(totalMistakes <= 2 ? 1 : totalMistakes <= 5 ? 0.5 : 0);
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
    newTake();
    place = { skill: 'talk', level: 0, item: t.ask };
  }

  // ---- results ----
  const missed = (skill) => window.AbilityMap.history(skill).slice(-14).filter((e) => e.v < 1).map((e) => e.q + (e.v ? ' (nearly)' : ''));
  function report() {
    return ['Chinese check ' + window.Site.version + ', ' + window.AbilityMap.emoji].concat(SKILLS.map((s) => {
      const e = window.AbilityMap.estimate(s.id);
      return e ? `${s.en}: level ${e.level} of 12 (likely ${e.low}-${e.high}, ${e.n} answers). Missed lately: ${missed(s.id).join(', ') || 'none'}` : `${s.en}: not tested`;
    })).concat([window.Plan.counted() ? `Characters read: about ${window.Plan.counted().n}` : 'Characters: not counted']).join('\n');
  }
  function results() {
    stopRecording(); run = null;
    const rows = SKILLS.map((s) => {
      const e = window.AbilityMap.estimate(s.id);
      return el('tr', {}, el('th', {}, s.icon + ' ' + s.en),
        el('td', {}, levelText(e), e ? el('div', { class: 'small' }, `likely ${e.low} to ${e.high}`) : null),
        el('td', {}, e ? missed(s.id).join('、') || 'none' : ''));
    });
    const box = el('textarea', { readonly: '', 'aria-label': 'Result text' });
    box.value = report();
    show(el('h1', {}, '📋 结果 · ' + window.AbilityMap.emoji),
      el('table', {}, el('tr', {}, el('th', {}, 'Skill'), el('th', {}, 'Level'), el('th', {}, 'To practise')), ...rows),
      el('p', { class: 'small' }, 'A first guess, not a grade. Level 9 is the end of primary school; 12 is high school.'),
      box, btn('📄 Copy for the tutor', 'go', () => {
        box.select();
        if (navigator.clipboard) navigator.clipboard.writeText(box.value).catch(() => logError('copy failed: select the text by hand'));
      }),
      btn('🗺️ 能力地图 Ability map', '', openMap), window.Flag.list(), btn('🏠', '', home), window.CheckSync.note());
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
  seg(startSeg, [1, 3, 5, 7, 9].map((n) => [n, String(n)]), 'begin');
  seg(readSeg, [['device', '🔊 App'], ['adult', '🧑 I read']], 'voice');
  const mine = el('div', { class: 'site-sec chars' },
    mk('div', { class: 'site-label' }, '小测 Check'), mk('div', { class: 'site-hint' }, 'Round 1 starts at level'), startSeg,
    mk('div', { class: 'site-hint' }, 'Who reads the words aloud'), readSeg, voiceNote,
    el('button', { type: 'button', class: 'site-btn', onclick: () => { document.getElementById('siteDrawer').hidden = true; home(); } }, '↺ Start again'),
    mk('div', { class: 'site-hint' }, 'Signed in, answers are saved to the family database; recordings never are. A recording is kept only when you save it. A lesson also keeps a backup here until you clear it.'));
  const drawer = document.getElementById('siteDrawer');
  drawer.insertBefore(mine, drawer.children[1]);
  const checkVoice = () => { voiceNote.textContent = zhVoice() ? '' : 'No Mandarin voice found on this device yet. Choose “I read” if it sounds wrong.'; };
  if (hasTTS) speechSynthesis.addEventListener('voiceschanged', checkVoice);
  checkVoice();
  window.AbilityMap.init(mapHelpers());
  document.addEventListener('check-synced', () => { if (!run && document.querySelector('.skills')) home(); });
  home();
})();
