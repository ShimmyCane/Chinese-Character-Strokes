'use strict';
// Record a whole lesson. The sound stays on this device: pieces go to a backup (IndexedDB) every few seconds,
// so a closed page loses little, and the grown-up saves one file at the end. Nothing is sent.
window.Lesson = (() => {
  const PIECE_MS = 5000;
  let ui = null;      // { el, btn, show, home, logError } from app.js
  let live = null;    // the recording in progress
  let unsaved = null; // { blob, name } finished, and not yet confirmed as a file

  // ---- backup ----
  let dbPromise = null;
  const open = () => (dbPromise = dbPromise || new Promise((ok, no) => {
    const r = indexedDB.open('chinese-check-lesson', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pieces', { autoIncrement: true });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }));
  async function store(mode, work) {
    const db = await open();
    return new Promise((ok, no) => {
      const t = db.transaction('pieces', mode), req = work(t.objectStore('pieces'));
      t.oncomplete = () => ok(req.result); t.onerror = t.onabort = () => no(t.error);
    });
  }
  const addPiece = (piece) => store('readwrite', (s) => s.add(piece));
  const readPieces = () => store('readonly', (s) => s.getAll());
  const clearPieces = () => store('readwrite', (s) => s.clear());

  // ---- small helpers ----
  const clock = (ms) => {
    const s = Math.floor(ms / 1000), two = (n) => String(n).padStart(2, '0');
    return (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
  };
  const fileName = (started, type) => {
    const d = new Date(started), two = (n) => String(n).padStart(2, '0');
    const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
    return `lesson-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.${ext}`;
  };
  const megabytes = (n) => (n / 1048576).toFixed(1) + ' MB';

  window.addEventListener('beforeunload', (e) => { if (live || unsaved) { e.preventDefault(); e.returnValue = ''; } });
  // the screen lock is dropped whenever the page is hidden, so ask again on return
  document.addEventListener('visibilitychange', () => { if (live && document.visibilityState === 'visible') keepAwake(live); });
  async function keepAwake(rec) {
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (rec !== live) { lock.release(); return; }
      rec.lock = lock; rec.awake.textContent = 'The screen will stay on. Keep this page in front.';
    } catch (e) { rec.awake.textContent = 'This browser may let the screen sleep. Turn off auto-lock and keep this page in front.'; }
  }

  function canLeave() {
    if (live) { alert('A lesson is being recorded. Stop it first.'); return false; }
    if (unsaved && !confirm('This lesson is not saved as a file yet. Leave this page?')) return false;
    unsaved = null;
    return true;
  }

  // ---- screens ----
  async function start(options) {
    ui = options;
    let left = [];
    try { left = await readPieces(); } catch (e) { ui.logError('lesson backup: ' + (e && e.message)); }
    if (left.length) {
      // only the latest recording: pieces share its start time
      const started = left[left.length - 1].started, mine = left.filter((p) => p.started === started);
      return finished(new Blob(mine.map((p) => p.data), { type: mine[0].type }), started, 'A lesson was found that was not cleared. Save it, or clear it to record a new one.');
    }
    ready();
  }

  function ready(problem) {
    const { el, btn, show, home } = ui;
    const go = btn('⏺️ 开始 Start recording', 'go', async () => { go.disabled = true; await record(go); });
    show(el('h2', {}, '📼 上课 Lesson'),
      el('p', { class: 'warn' }, '👋 Tell everyone in the room that you are recording, and ask if that is all right.'),
      problem ? el('p', { class: 'warn' }, problem) : null,
      el('div', { class: 'stagebox rec' }, el('time', {}, '00:00'), el('span', { class: 'state' }, 'Not recording')),
      go,
      el('div', { class: 'adult' },
        el('div', {}, 'Put the device on the table, closer to the child than to you. Turn off music and TV.'),
        el('div', {}, 'Optional: when it starts, each person says a sentence or two, one at a time (“我是…”). It helps tell the voices apart. The page does not keep names, but they will be in the sound file.')),
      el('p', { class: 'small' }, 'The sound stays on this device. Nothing is sent.'),
      btn('🏠', '', home));
  }

  async function record(go) {
    const { el, btn, show, logError } = ui;
    if (!(navigator.mediaDevices && window.MediaRecorder)) return ready('Recording is not available in this browser.');
    let stream;
    try {
      // lesson H10: these clean up phone calls, and spoil quiet voices, pauses and pitch
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { logError('microphone: ' + e.message); return ready('The microphone did not start. Allow it in the browser settings, then try again.'); }

    if (!go.isConnected) { stream.getTracks().forEach((t) => t.stop()); return; } // left while the question was open

    const time = el('time', {}, '00:00'), state = el('span', { class: 'state', role: 'status' }, 'Recording');
    const bar = el('i'), size = el('span', { class: 'small' }, 'Listening…');
    const box = el('div', { class: 'stagebox rec on' }, time, state, el('div', { class: 'level', 'aria-hidden': 'true' }, bar), size);
    const awake = el('p', { class: 'small' }), warn = el('p', { class: 'warn', hidden: '' });
    let lasting = ''; // a warning that stays for the whole recording
    const say = (text) => { warn.textContent = [lasting, text].filter(Boolean).join(' '); warn.hidden = !warn.textContent; };

    const rec = live = { started: Date.now(), parts: [], bytes: 0, awake, queue: Promise.resolve(), backup: true };
    let recorder;
    try { recorder = new MediaRecorder(stream, { audioBitsPerSecond: 128000 }); recorder.start(PIECE_MS); }
    catch (e) { live = null; stream.getTracks().forEach((t) => t.stop()); logError('recorder: ' + e.message); return ready('Recording did not start in this browser.'); }

    recorder.ondataavailable = (e) => {
      if (!e.data.size) return;
      rec.parts.push(e.data); rec.bytes += e.data.size;
      size.textContent = megabytes(rec.bytes) + ' recorded';
      if (!rec.backup) return;
      // one after another, so the pieces stay in order
      rec.queue = rec.queue.then(async () => addPiece({ started: rec.started, type: e.data.type || recorder.mimeType, data: await e.data.arrayBuffer() }))
        .catch((err) => { rec.backup = false; logError('lesson backup: ' + (err && err.message)); lasting = 'No backup copy on this device. Keep this page open until you save the file.'; say(''); });
    };
    recorder.onerror = (e) => logError('recorder: ' + ((e.error && e.error.message) || 'error'));
    const track = stream.getAudioTracks()[0];
    track.onmute = () => say('The microphone was interrupted. Check that nothing else is using it.');
    track.onunmute = () => say('');

    // level bar, and a warning when nothing is heard for a while
    let sound, meter, heard = Date.now(), quiet = false;
    try {
      sound = new (window.AudioContext || window.webkitAudioContext)(); meter = sound.createAnalyser(); meter.fftSize = 16384; // longer than the 250 ms between looks, so no sound is missed
      sound.createMediaStreamSource(stream).connect(meter); sound.resume();
    } catch (e) { meter = null; logError('level bar: ' + e.message); }
    const wave = new Uint8Array(16384);
    const timer = setInterval(() => {
      time.textContent = clock(Date.now() - rec.started);
      if (!meter || sound.state !== 'running') return;
      meter.getByteTimeDomainData(wave);
      const peak = wave.reduce((m, v) => Math.max(m, Math.abs(v - 128)), 0) / 128;
      bar.style.width = Math.min(100, Math.round(Math.sqrt(peak) * 100)) + '%';
      if (peak > 0.02) { heard = Date.now(); if (quiet) { quiet = false; say(''); } }
      else if (!quiet && Date.now() - heard > 30000) { quiet = true; say('Nothing heard for 30 seconds. Is the microphone covered?'); }
    }, 250);

    let asked = false;
    recorder.onstop = async () => { // also runs by itself if the microphone is taken away
      clearInterval(timer); if (sound) sound.close();
      stream.getTracks().forEach((t) => t.stop());
      if (rec.lock) rec.lock.release().catch(() => {});
      const length = Date.now() - rec.started;
      const blob = new Blob(rec.parts, { type: (rec.parts[0] && rec.parts[0].type) || recorder.mimeType });
      // hold the unsaved state before letting go of `live`, so the leave warning never lapses
      if (blob.size) unsaved = { blob };
      live = null;
      await rec.queue;
      if (!blob.size) return ready('No sound was recorded.');
      finished(blob, rec.started, (asked ? '' : 'The recording stopped by itself. What was recorded is here. ') + 'Length ' + clock(length) + '.');
    };
    show(el('h2', {}, '📼 上课 Lesson'), box, warn,
      btn('⏹️ 停 Stop', 'no', () => { asked = true; if (recorder.state !== 'inactive') recorder.stop(); }), awake,
      el('p', { class: 'small' }, 'Everyone here should know this is recording.'));
    if (track.muted) track.onmute();
    keepAwake(rec);
  }

  function finished(blob, started, note) {
    const { el, btn, show, home, logError } = ui;
    const name = fileName(started, blob.type), url = URL.createObjectURL(blob);
    unsaved = { blob };
    const clear = async (question) => {
      if (!confirm(question)) return;
      try { await clearPieces(); } catch (e) { logError('lesson backup: ' + (e && e.message)); }
      unsaved = null; URL.revokeObjectURL(url); ready();
    };
    const done = btn('✓ The file is saved', 'mid', () => clear('Did you find the file and hear it play? The backup on this page will be cleared.'));
    done.disabled = true;
    const link = el('a', { class: 'btn go', href: url, download: name, onclick: () => { done.disabled = false; } }, '💾 Save the file');
    show(el('h2', {}, '📼 上课 Lesson'),
      el('div', { class: 'stagebox rec' }, el('span', { class: 'state' }, 'Stopped. Not saved yet'), el('span', { class: 'small' }, name + ' · ' + megabytes(blob.size))),
      el('p', {}, note), el('audio', { controls: '', src: url }), el('br'), link, el('br'), done,
      el('p', { class: 'small' }, 'Keep the file somewhere private. Never put it in a repo. A grown-up can turn it into a report on a computer: see tools/lesson/README.md.'),
      btn('🗑️ Throw away', 'no', () => clear('Throw this lesson away? It cannot be brought back.')), btn('🏠', '', home));
  }

  return { open: start, canLeave };
})();
