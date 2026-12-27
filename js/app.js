// Chinese Character Strokes: see the pinyin, write the character stroke by stroke.
// Each weekly batch is a tab (by upload date, newest first). Strokes come from data/strokes.js (hanzi-writer).
// A wrong stroke is corrected on the spot; after a set number of misses the right answer is shown and
// its stroke order is played, then the child writes it again. Hints match 中文汉字数独 3.0 (描红).
// Shares the look (style.css) with that game; the feedback box follows 02 Refs/Skills/feedback_notes.md.

const APP_VERSION = '0.12.0';
const CHANGELOG = [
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

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];

function logError(msg, err) {
  errors.push(`${new Date().toLocaleTimeString()} ${msg}${err ? ': ' + (err.message || err) : ''}`);
  $('errorList').innerHTML = errors.map(e => `<li>${e}</li>`).join('');
  $('errorsPanel').hidden = !S.settings.showErrors;
}
function load(key, fallback) {
  try { const v = localStorage.getItem('zhbh.' + key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem('zhbh.' + key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ }
}

const DEFAULTS = { script: 'simplified', traceGuide: true, showAfter: 2, animSpeed: 'normal', readAloud: true, strokeNames: true, sound: true, showErrors: false };
const S = {
  settings: { ...DEFAULTS, ...load('settings', {}) },
  batches: Array.isArray(window.BATCHES) ? window.BATCHES : [],
  strokes: window.STROKES || {},
  tab: 0,
};
const T = {
  writer: null, writerKey: '', writerCh: '',
  item: null, n: 0, next: 0, mistakes: 0, hints: 0, slips: [], marks: [],
  finished: false, revealed: false, busy: false,
};

// ---------- speech (Web Speech, silent if the browser can't speak) ----------
const Say = (() => {
  const can = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  let voice = null;
  function pickVoice() {
    try {
      const vs = speechSynthesis.getVoices();
      voice = vs.find(v => /^zh[-_](TW|HK|CN)/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
    } catch (e) { voice = null; }
  }
  if (can()) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-TW'; u.rate = 0.7;
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
  return {
    unlock() { if (can()) { try { speak(''); } catch (e) { /* nothing to unlock */ } } },
    read(text) {
      if (!can() || !S.settings.readAloud || !text) return;
      try { speechSynthesis.cancel(); speak(text); } catch (e) { logError('朗讀出錯', e); }
    },
    queue(text) {
      if (!can() || !S.settings.readAloud || !text) return;
      try { speak(text); } catch (e) { logError('朗讀出錯', e); }
    },
    cancel() { if (can()) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } } },
  };
})();

// ---------- sounds (Web Audio, made in code) ----------
const sfx = (() => {
  let ctx = null;
  const on = () => S.settings.sound;
  function tone(freq, dur, type = 'sine', vol = 0.15, when = 0) {
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const t = ctx.currentTime + when;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur);
    } catch (e) { /* no audio here */ }
  }
  return {
    good() { if (on()) { tone(660, 0.12); tone(880, 0.14, 'sine', 0.15, 0.08); } },
    bad() { if (on()) tone(220, 0.2, 'triangle', 0.15); },
    pick() { if (on()) tone(520, 0.06, 'square', 0.05); },
    win() { if (on()) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'sine', 0.15, i * 0.12)); },
  };
})();

// ---------- stroke names (a shape guess, copied from 汉字数独 engine.js) ----------
function strokeName(medUp) {
  const med = medUp.map(([x, y]) => [x, -y]);   // flip so +y is down the screen
  const n = med.length;
  if (n < 2) return '點';
  const seg = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.hypot(dx, dy) < 2) return null;
    if (Math.abs(dy) <= 0.45 * Math.abs(dx)) return '橫';
    if (Math.abs(dx) <= 0.45 * Math.abs(dy)) return dy > 0 ? '豎' : '提';
    if (dy > 0) return dx < 0 ? '撇' : '捺';
    return '提';
  };
  let len = 0;
  for (let i = 1; i < n; i++) len += Math.hypot(med[i][0] - med[i - 1][0], med[i][1] - med[i - 1][1]);
  if (len < 110) return '點';
  const m = Math.floor(n / 2);
  const a = seg(med[0], med[m]), b = seg(med[m], med[n - 1]);
  const overall = seg(med[0], med[n - 1]) || '點';
  const end = seg(med[Math.max(0, n - 3)], med[n - 1]);
  const right = (a === '橫' && b === '豎') || (a === '豎' && b === '橫');
  if (right) {
    if (end === '提' || end === '撇') return a === '橫' ? (b === '豎' ? '橫折鉤' : '橫鉤') : '豎彎鉤';
    return a === '橫' ? '橫折' : '豎折';
  }
  if (end === '提' && (overall === '豎' || overall === '橫')) return overall + '鉤';
  return overall;
}
const nameOf = i => {
  const d = T.item && S.strokes[shown(T.item.ch)];
  return d && d.medians[i] ? strokeName(d.medians[i]) : '';
};
const names = () => S.settings.strokeNames !== false;

// ---------- the writing board ----------
function boardSize() { return Math.max(200, Math.round($('traceBoard').clientWidth)); }
function pad(w) { return Math.round(w * 0.06); }

function ensureWriter() {
  if (typeof HanziWriter === 'undefined') throw new Error('hanzi-writer.min.js 沒有載入');
  const w = boardSize();
  const speed = S.settings.animSpeed === 'slow' ? 0.5 : 1;
  const key = speed + '|' + S.settings.traceGuide;
  if (T.writer && T.writerKey === key) { T.writer.updateDimensions({ width: w, height: w, padding: pad(w) }); return; }
  $('traceTarget').innerHTML = '';
  T.writer = HanziWriter.create($('traceTarget'), shown(T.item.ch), {
    width: w, height: w, padding: pad(w),
    charDataLoader: (char, ok, fail) => (S.strokes[char] ? ok(S.strokes[char]) : fail()),
    showCharacter: false, showOutline: S.settings.traceGuide,
    strokeColor: '#3b3248', outlineColor: '#dac9a8', drawingColor: '#3b3248',
    highlightColor: '#35b383', radicalColor: '#3f9d9a',
    drawingWidth: Math.max(8, Math.round(w / 24)),
    strokeAnimationSpeed: speed, strokeFadeDuration: 250, delayBetweenStrokes: 300,
    leniency: 1.4, showHintAfterMisses: false, markStrokeCorrectAfterMisses: 5, highlightOnComplete: false,
  });
  T.writerKey = key;
  T.writerCh = shown(T.item.ch);
}

function say(t) { $('message').textContent = t; }

function renderDots(box = $('strokeDots'), big = false) {
  box.classList.toggle('big', big);
  box.innerHTML = Array.from({ length: T.n }, (_, i) => {
    const cls = T.marks[i] || (i === T.next && !T.finished ? 'next' + (T.slips[i] ? ' slip' : '') : '');
    return `<i class="${cls}">${i + 1}</i>`;
  }).join('');
}

// ---------- one attempt ----------
function startQuiz() {
  Object.assign(T, { next: 0, mistakes: 0, hints: 0, slips: [], marks: [], finished: false });
  $('done').hidden = true;
  renderDots();
  ensureWriter();
  if (T.revealed) {
    say('跟著寫一次，記住它');
  } else {
    say('照著淡淡的字，一筆一筆寫，注意筆順喔');
    Say.read(T.item.ch);
    if (names() && T.n) Say.queue(nameOf(0));
  }
  T.writer.quiz({
    showOutline: S.settings.traceGuide,
    onMistake: s => {
      T.mistakes++; T.slips[s.strokeNum] = true;
      sfx.bad();
      say(s.isBackwards ? '這一筆寫反了，換個方向' : `不對哦，現在該寫第 ${s.strokeNum + 1} 筆`);
      renderDots();
      if (T.mistakes >= S.settings.showAfter) reveal();
    },
    onCorrectStroke: s => {
      T.marks[s.strokeNum] = T.slips[s.strokeNum] ? 'slip' : 'ok';
      T.next = s.strokeNum + 1;
      sfx.good();
      say(T.next < T.n ? `好！下一筆是第 ${T.next + 1} 筆` : '');
      if (names() && T.next < T.n) Say.queue(nameOf(T.next));
      renderDots();
    },
    onComplete: () => finish(),
  });
}

// Wrong too many times (or 👀 pressed): show the right answer, play its stroke order, then write it again.
async function reveal() {
  if (T.busy || T.finished || !T.writer) return;
  T.revealed = true;
  T.writer.cancelQuiz();
  say('沒關係，看看正確的寫法');
  Say.read(T.item.ch);
  await animate();
}

// ---------- grade ----------
function finish() {
  T.finished = true;
  const clean = T.marks.filter(m => m === 'ok').length;
  const stars = T.revealed ? 1 : T.mistakes === 0 && T.hints === 0 ? 3 : T.mistakes + T.hints <= 2 ? 2 : 1;
  const best = load('stars', {});
  best[T.item.ch] = Math.max(best[T.item.ch] || 0, stars);
  save('stars', best);
  renderDots(); renderPicker(); renderTotals();
  $('doneTitle').textContent = stars === 3 ? '筆順全對！' : '寫完了！';
  $('doneStars').textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
  $('doneText').textContent = T.revealed
    ? `這個字看了答案，再寫一次，下次會更好。`
    : stars === 3
    ? `${T.n} 筆都是第一次就寫對，一筆都沒錯！`
    : `${T.n} 筆裡有 ${clean} 筆一次寫對${T.hints ? `，用了 ${T.hints} 次提示` : ''}。再寫一次，拿更多星星吧！`;
  renderDots($('doneDots'), true);
  say('');
  setTimeout(() => {
    if (!T.finished) return;
    $('done').hidden = false;
    if (stars >= 2) sfx.win(); else sfx.good();
    Say.read(T.item.ch);
  }, 700);
}

// ---------- buttons ----------
async function animate() {
  if (!T.writer || T.busy) return;
  T.busy = true;
  const run = T.run = (T.run || 0) + 1;   // setItem moves T.run on, which ends this loop
  T.writer.cancelQuiz();
  $('done').hidden = true;
  await T.writer.hideCharacter({ duration: 0 });
  await T.writer.showOutline();
  T.next = -1; T.marks = []; T.finished = false;
  for (let i = 0; i < T.n; i++) {
    T.next = i;
    renderDots();
    say(`第 ${i + 1} 筆`);
    sfx.pick();
    await T.writer.animateStroke(i);
    if (run !== T.run) return;
    T.marks[i] = 'ok';
    await sleep(250);
    if (run !== T.run) return;
  }
  await sleep(500);
  if (run !== T.run) return;
  T.busy = false;
  await T.writer.hideCharacter({ duration: 0 });
  if (run !== T.run) return;
  startQuiz();
  say('現在你來寫！');
}

function hint() {
  if (!T.writer || T.busy || T.finished) return;
  T.hints++;
  say(`💡 看，這是第 ${T.next + 1} 筆`);
  if (names()) Say.read(nameOf(T.next));
  T.writer.highlightStroke(T.next);
  renderDots();
}

function help() {
  if (!T.writer || T.busy || T.finished) return;
  say(`🙋 這一筆叫「${nameOf(T.next)}」`);
  Say.read(nameOf(T.next));
}

function redo() {
  if (!T.writer || T.busy) return;
  T.writer.cancelQuiz();
  startQuiz();
}

// ---------- tabs, picking, info ----------
// the character shown for a stored (traditional) character: simplified unless the script setting says traditional
const shown = ch => (S.settings.script === 'traditional' ? ch : (window.SIMPLIFIED && window.SIMPLIFIED[ch]) || ch);
const tabItems = () => (S.batches[S.tab] ? S.batches[S.tab].items : []);
const tabLabel = () => (S.batches[S.tab] ? `${S.batches[S.tab].date} · ${S.batches[S.tab].lesson}` : '');

function renderTabs() {
  $('tabs').innerHTML = S.batches.map((b, i) =>
    `<button class="tab${i === S.tab ? ' on' : ''}" data-i="${i}">${b.date} · ${b.lesson}</button>`).join('');
  $('lessonTag').textContent = S.batches[S.tab] ? S.batches[S.tab].lesson : '';
}

function renderPicker() {
  const best = load('stars', {});
  $('pickGrid').innerHTML = tabItems().map(it => {
    const s = best[it.ch] || 0;
    return `<div class="pick s${s}${T.item && it.ch === T.item.ch ? ' cur' : ''}" data-ch="${it.ch}">${shown(it.ch)}${s ? `<small>${'★'.repeat(s)}</small>` : ''}</div>`;
  }).join('');
}

function renderInfo() {
  $('big').textContent = shown(T.item.ch);
  $('py').textContent = T.item.py;
  $('count').textContent = `${T.n} 筆`;
  $('lessonTag').textContent = S.batches[S.tab].lesson;
}

function renderTotals() {
  const best = load('stars', {});
  const got = Object.keys(best).filter(c => best[c] > 0).length;
  $('starTotal').textContent = Object.values(best).reduce((a, b) => a + b, 0);
  $('doneCount').textContent = got;
}

function pickNext() {
  const items = tabItems();
  if (!items.length) return null;
  const best = load('stars', {});
  const cur = T.item && T.item.ch;
  const pool = items.filter(i => i.ch !== cur);
  const list = pool.length ? pool : items;
  const lowest = Math.min(...list.map(i => best[i.ch] || 0));
  const cands = list.filter(i => (best[i.ch] || 0) === lowest);
  return cands[Math.floor(Math.random() * cands.length)];
}

function setItem(item) {
  if (!item) { logError('這一課沒有字'); return; }
  if (!S.strokes[shown(item.ch)]) { logError(`「${shown(item.ch)}」沒有筆順資料，請重新產生 data/strokes.js`); say('這個字還沒有筆順資料'); return; }
  T.item = item;
  T.n = S.strokes[shown(item.ch)].strokes.length;
  T.revealed = false;
  T.busy = false;
  T.run = (T.run || 0) + 1;
  ensureWriter();
  if (T.writerCh !== shown(item.ch)) { T.writer.cancelQuiz(); T.writer.setCharacter(shown(item.ch)); T.writerCh = shown(item.ch); }
  renderInfo();
  renderPicker();
  if (window.AppNotes) AppNotes.setContext({ item: item.ch, label: `${tabLabel()} · ${item.ch}` });
  startQuiz();
}

function selectTab(i) {
  S.tab = i;
  save('tab', S.batches[i].date);
  renderTabs();
  setItem(pickNext());
}

// ---------- settings (gear drawer) ----------
const BOOL_KEYS = ['traceGuide', 'readAloud', 'strokeNames', 'sound', 'showErrors'];
function asStr(v) { return typeof v === 'boolean' ? (v ? '1' : '0') : String(v); }
function syncSettings() {
  document.querySelectorAll('.seg[data-key]').forEach(seg => {
    const cur = asStr(S.settings[seg.dataset.key]);
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === cur));
  });
  $('errorsPanel').hidden = !S.settings.showErrors;
}
function setSetting(key, raw) {
  let v = raw;
  if (BOOL_KEYS.includes(key)) v = raw === '1';
  else if (key === 'showAfter') v = Number(raw);
  S.settings[key] = v;
  save('settings', S.settings);
  syncSettings();
  if (key === 'script') { try { localStorage.setItem('zhbh.script', JSON.stringify(v)); } catch (e) { /* storage blocked */ } }   // the worksheets read this
  if (key === 'script' && T.item) { renderPicker(); renderInfo(); if (T.writer) { T.writer.cancelQuiz(); T.writer = null; } setItem(T.item); }
  if (key === 'traceGuide' || key === 'animSpeed') {
    // The board is rebuilt on the next attempt with the new guide and speed.
    if (T.item) { T.writer = null; T.writerCh = ''; setItem(T.item); }
  }
}

// ---------- startup ----------
function init() {
  $('version').textContent = APP_VERSION;
  $('changelog').innerHTML = CHANGELOG.map(l => `<li>${l}</li>`).join('');
  syncSettings();
  if (!S.batches.length) { logError('沒有字表資料（data/batches.js）'); say('還沒有字表'); return; }
  const savedDate = load('tab', null);
  const idx = S.batches.findIndex(b => b.date === savedDate);
  S.tab = idx >= 0 ? idx : 0;
  renderTabs();
  setItem(pickNext());
  renderTotals();
}

document.addEventListener('DOMContentLoaded', () => {
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (b) selectTab(Number(b.dataset.i));
  });
  $('pickGrid').addEventListener('click', e => {
    const p = e.target.closest('[data-ch]'); if (!p) return;
    const item = tabItems().find(i => i.ch === p.dataset.ch);
    if (item) setItem(item);
  });
  $('btnSay').addEventListener('click', () => { Say.unlock(); Say.read(T.item && T.item.ch); });
  $('btnHelp').addEventListener('click', help);
  $('btnHint').addEventListener('click', hint);
  $('btnAnim').addEventListener('click', () => { Say.unlock(); animate(); });
  $('btnAnswer').addEventListener('click', () => { Say.unlock(); reveal(); });
  $('btnRedo').addEventListener('click', redo);
  $('btnAgain').addEventListener('click', redo);
  $('btnNext').addEventListener('click', () => { Say.cancel(); setItem(pickNext()); });
  $('btnNext2').addEventListener('click', () => { Say.cancel(); setItem(pickNext()); });
  $('gear').addEventListener('click', () => { $('drawer').hidden = false; });
  $('closeDrawer').addEventListener('click', () => { $('drawer').hidden = true; });
  document.querySelectorAll('.seg[data-key] button').forEach(b => b.addEventListener('click', () => {
    setSetting(b.parentElement.dataset.key, b.dataset.v);
  }));
  $('resetStars').addEventListener('click', () => { save('stars', {}); renderPicker(); renderTotals(); });
  $('clearErrors').addEventListener('click', () => { errors.length = 0; $('errorList').innerHTML = ''; });
  init();
});
