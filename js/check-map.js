'use strict';
// The ability map: every answer and tutor mark is kept with its date, on this device and, when signed in,
// in the family database (js/check-sync.js). One circle is one skill at one level. Its colour comes from
// the last three answers; the skill's level is estimated from its last 30 (js/check-adapt.js).
(() => {
  const KEY = 'chinese-check.map.v1';
  const STALE_DAYS = 21;
  // [what the level asks, the face on its circle]
  const LABELS = {
    listen: [['Single words', '🐶'], ['How many, and', '🔢'], ['Who is doing what', '🏃'], ['Where, who is taller', '📦'], ['Short stories', '📖'],
      ['Cause and order', '⏱️'], ['Unsaid meaning', '💡'], ['The main point', '🎯'], ['Argument', '⚖️'], ['Nuance', '🎭'], ['Reasoning', '🧠'], ['Classical ideas', '📜']],
    speak: [['Names a thing', '🍌'], ['Counts, colours', '🔴'], ['Says an action', '🐸'], ['Says where', '❓'], ['Tells what happens', '💬'],
      ['Explains how', '🍳'], ['Tells a story', '📖'], ['Gives reasons', '🤔'], ['Makes a speech', '🎤'], ['Debates', '⚖️'], ['Weighs a case', '🧑‍⚖️'], ['Argues and negotiates', '🤝']],
    read: [['大 日 人', '人'], ['水 木 火', '火'], ['Two-character words', '小鸟'], ['Short sentences', '。'], ['Longer sentences', '📜'],
      ['Paragraph lines', '段'], ['Idioms and poems', '诗'], ['Meaning between lines', '意'], ['Judges writing', '评'], ['Classical lines', '古'], ['Classical prose', '文'], ['Poetry and irony', '讽']],
    write: [['一 二 十', '一'], ['人 口 大', '大'], ['山 月 水', '水'], ['木 手 羊', '羊'], ['我 爱 家', '家'],
      ['朋 洗 想', '想'], ['植 湖 静', '静'], ['慕 豫 避', '避'], ['融 嘱 瞻', '融'], ['譬 蹈 赢', '赢'], ['憬 髓 瑕', '髓'], ['耄 饕 尬', '尬']]
  };
  const TOP = window.Adapt.TOP;
  const HOME_IDEA = {
    listen: 'Hide a toy. Say where it is; the child finds it.',
    speak: 'Look at one picture together. Ask 然后呢？ and wait.',
    read: 'Point to one sign or book word a day.',
    write: 'Write one character big, in the air, then on paper.'
  };
  const STATES = { fog: 'Not seen yet', secure: 'Can do', growing: 'Growing', notyet: 'Not yet' };
  const MARKS = { 1: '✓ 会', 0.5: '🙂 差一点', 0: '○ 还不会' };

  // one map each; the emoji is the family member's own, and picks the drawing
  const WHO = { a: ['🐮', 'Calf'], b: ['🐶', 'Puppy'], m: ['🐮🎀', 'Ribbon cow'], t: ['🐯', 'Tiger'] };
  const IDS = Object.keys(WHO);
  const blank = () => Object.fromEntries(IDS.map((c) => [c, []]));
  let data = { kids: blank() };
  // which child: shared with review.html, so switching on one page holds on the other
  const CHILD = 'zhbh.child';
  let child = 'a';
  try { const c = JSON.parse(localStorage.getItem(CHILD)); if (WHO[c]) child = c; } catch (e) { /* not chosen yet */ }
  let sel = null;       // 'skill:stage'
  let marked = [];      // tutor marks made since the map was opened, for undo
  let h = null;         // helpers from check.js
  const valid = (e) => e && typeof e.t === 'string' && !Number.isNaN(Date.parse(e.t)) && (LABELS[e.s] || e.s === 'chars') && Number.isInteger(e.g) && e.g >= 0 && e.g < TOP && [0, 0.5, 1].includes(e.v);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) data = { kids: Object.fromEntries(IDS.map((c) => [c, (saved.kids[c] || []).filter(valid)])) };
  } catch (e) { setTimeout(() => window.logError('the saved ability map could not be read'), 0); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { window.logError('storage is blocked: the map lasts until the page closes'); } };

  const log = () => data.kids[child];
  const sync = () => { if (window.CheckSync) window.CheckSync.later(); };
  function add(s, g, v, by, q, vo) {
    const e = { t: new Date().toISOString(), s, g, v, by, q, vo };
    log().push(e); store(); sync();
    return e;
  }
  // an entry taken out is remembered until the database has been told
  const GONE = 'chinese-check.removed.v1';
  const removedRows = () => { try { return JSON.parse(localStorage.getItem(GONE) || '[]'); } catch (e) { return []; } };
  const keepRemoved = (rows) => { try { localStorage.setItem(GONE, JSON.stringify(rows)); } catch (e) { window.logError('storage is blocked'); } };
  const idOf = (c, e) => [WHO[c][0], e.t, e.s, e.g].join('|');
  const row = (c, e) => ({
    id: idOf(c, e), who: WHO[c][0], skill: e.s, level: e.g + 1, score: e.v, source: e.by === 'tutor' ? 'tutor' : 'check',
    item: String(e.q || ''), voice: e.vo || null, removed: false, version: window.Site.version, answered_at: e.t
  });
  const tombstone = (c, list) => { keepRemoved(removedRows().concat(list.map((e) => Object.assign(row(c, e), { removed: true })))); sync(); };
  function remove(e) {
    const i = log().indexOf(e);
    if (i >= 0) { log().splice(i, 1); store(); tombstone(child, [e]); }
  }
  // take in the database's rows: add what is new here, drop what was removed elsewhere
  function merge(rows) {
    const waiting = new Set(removedRows().map((r) => r.id));
    let changed = false;
    rows.forEach((r) => {
      const c = IDS.find((k) => WHO[k][0] === r.who);
      if (!c) return;
      const i = data.kids[c].findIndex((e) => idOf(c, e) === r.id);
      if (r.removed) { if (i >= 0) { data.kids[c].splice(i, 1); changed = true; } return; }
      const e = { t: r.id.split('|')[1], s: r.skill, g: r.level - 1, v: Number(r.score), by: r.source, q: r.item, vo: r.voice || undefined };
      if (i < 0 && !waiting.has(r.id) && valid(e)) { data.kids[c].push(e); changed = true; }
    });
    if (changed) store();
    return changed;
  }

  const of = (s, g) => log().filter((e) => e.s === s && e.g === g).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  function state(list) {
    if (!list.length) return 'fog';
    const last = list.slice(-3), got = last.reduce((a, e) => a + e.v, 0);
    if (last.length === 3 && got >= 2.5) return 'secure';
    return got / last.length >= 0.5 ? 'growing' : 'notyet';
  }
  const days = (t) => Math.floor((Date.now() - Date.parse(t)) / 864e5);
  const stale = (list) => list.length > 0 && days(list[list.length - 1].t) >= STALE_DAYS;
  const nodes = (skills) => [].concat(...skills.map((k) => LABELS[k.id].map(([label, face], g) => {
    const list = of(k.id, g);
    return { id: k.id + ':' + g, k, g, label, face, list, st: state(list), old: stale(list) };
  })));
  // ask next: in each skill, the lowest circle that is not a fresh "can do"
  const byTime = (skill) => log().filter((e) => e.s === skill).sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  const estimate = (skill) => { const list = byTime(skill).slice(-30); return list.length ? Object.assign(window.Adapt.estimate(list, skill), { n: list.length }) : null; };
  // when each question was last asked, so a new round brings new ones
  const askedAt = (skill, name) => log().reduce((a, e) => (e.s === skill && e.q === name ? Math.max(a, Date.parse(e.t)) : a), 0);
  // ask next: just above the estimated level, skipping fresh "can do"
  const nextIds = (all) => new Set(h.skills.map((k) => {
    const est = estimate(k.id), from = est ? Math.min(est.level, TOP - 1) : 0;
    return all.find((n) => n.k === k && n.g >= from && (n.st !== 'secure' || n.old));
  }).filter(Boolean).map((n) => n.id));

  // the child toggle, upper right. With nothing to redraw (a question is open) it is locked.
  let onSwitch = null;
  function toggle(after) {
    onSwitch = after || null;
    let box = document.getElementById('kidToggle');
    if (!box) {
      box = document.createElement('div');
      box.id = 'kidToggle'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Who');
      box.append(...IDS.map((c) => {
        const button = document.createElement('button');
        button.type = 'button'; button.dataset.child = c; button.textContent = WHO[c][0]; button.setAttribute('aria-label', WHO[c][1]);
        button.addEventListener('click', () => {
          if (child === c || !onSwitch) return;
          child = c; sel = null; marked = [];
          try { localStorage.setItem(CHILD, JSON.stringify(c)); } catch (e) { window.logError('storage is blocked: the child is not remembered'); }
          onSwitch();
        });
        return button;
      }));
      document.body.append(box);
    }
    box.querySelectorAll('button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.child === child));
      button.disabled = !onSwitch && button.dataset.child !== child;
    });
  }

  // ---- the page ----
  function plan(all) {
    const { el } = h;
    const low = (st) => all.filter((n) => n.st === st).sort((a, b) => a.g - b.g);
    const rows = [
      ['Warm up (can do)', low('secure').slice(-2)],
      ['Teach (growing or not yet)', [...low('notyet'), ...low('growing')].slice(0, 3)],
      ['Find out (not seen)', low('fog').slice(0, 2)]
    ];
    return el('section', { class: 'am-box' }, el('h2', {}, '📋 Next lesson'), ...rows.map(([name, list]) =>
      el('div', { class: 'am-plan' }, el('span', {}, name), ...(list.length ? list.map((n) =>
        el('button', { type: 'button', class: 'am-chip', onclick: () => { sel = n.id; draw(true); } }, n.k.icon + ' ' + n.label)) : ['—']))));
  }
  // one trail per skill, winding left to right; the panda stands at the first place to ask next
  const TRAIL = 'M50 40 C100 40 100 60 150 60 S200 40 250 40 S300 60 350 60 S400 40 450 40 S500 60 550 60 S600 40 650 40 S700 60 750 60 S800 40 850 40 S900 60 950 60 S1000 40 1050 40 S1100 60 1150 60';
  function trail() {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="am-trail" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true"><path d="${TRAIL}"/></svg>`;
    return t.content.firstChild;
  }
  function grid(all, next) {
    const { el } = h;
    const first = all.find((n) => next.has(n.id));
    const head = el('div', { class: 'am-row am-headrow' }, el('div'), ...Array.from({ length: TOP }, (_, i) => el('div', { class: 'am-head' }, 'L' + (i + 1) + ' ' + window.Adapt.name(i + 1).split(' ')[0])));
    const rows = h.skills.map((k) => {
      const mine = all.filter((n) => n.k === k);
      const est = estimate(k.id);
      return el('div', { class: 'am-row am-land k-' + k.id }, trail(),
        el('div', { class: 'am-lane' }, el('span', { class: 'badge' }, k.icon), el('small', {}, k.zh + ' ' + (est ? 'L' + est.level : '?'))),
        ...mine.map((n) => {
          const pips = [0, 1, 2].map((j) => {
            const e = n.list.slice(-3)[j];
            return el('b', { class: e ? { 1: 'y', 0.5: 'h', 0: 'n' }[e.v] : null });
          });
          return el('button', {
            type: 'button', class: 'am-cell' + (sel === n.id ? ' sel' : ''), 'data-node': n.id,
            'aria-label': `${k.en} level ${n.g + 1}, ${n.label}: ${STATES[n.st]}${n.old ? ', faded' : ''}`, 'aria-pressed': String(sel === n.id),
            onclick: () => { sel = n.id; draw(true); }
          }, el('span', { class: `am-dot ${n.st}${n.old ? ' stale' : ''}${next.has(n.id) ? ' next' : ''}` }, n.st === 'fog' ? '?' : n.face),
          n.st === 'secure' && !n.old ? el('span', { class: 'am-star' }, '★') : null,
          first === n ? window.Art.head(WHO[child][0]) : null,
          el('span', { class: 'am-lab' }, n.label), el('span', { class: 'am-pips' }, ...pips));
        }));
    });
    return el('section', { class: 'am-box am-scroll' }, head, ...rows);
  }
  function detail(n) {
    const { el, btn } = h;
    const ago = (e) => { const d = days(e.t); return d < 1 ? 'today' : d === 1 ? 'yesterday' : d + ' days ago'; };
    const mark = (v) => btn(MARKS[v], v === 1 ? 'go' : v ? 'mid' : 'no', () => { marked.push(add(n.k.id, n.g, v, 'tutor', 'lesson')); draw(true); });
    return el('section', { class: 'am-box', id: 'am-detail' },
      el('h2', {}, `${n.k.icon} ${n.k.zh} L${n.g + 1} ${window.Adapt.name(n.g + 1)} · ${n.label}`),
      el('p', {}, el('strong', {}, STATES[n.st]), n.old ? ' · faded: check again' : ''),
      ...(n.list.length ? n.list.slice(-6).reverse().map((e) => el('div', { class: 'am-ev' },
        el('span', {}, `${e.by === 'tutor' ? 'Tutor mark' : e.q} · ${ago(e)}`), el('span', {}, MARKS[e.v]))) : [el('p', { class: 'small' }, 'No answers yet.')]),
      el('h3', {}, 'Mark what you saw'), el('div', {}, mark(1), mark(0.5), mark(0),
        marked.length ? btn('↩︎ Undo mark', '', () => { remove(marked.pop()); draw(true); }) : null),
      btn('▶ Ask these three', 'say', () => h.ask(n.k.id, n.g)),
      el('h3', {}, 'Send home'), el('p', {}, HOME_IDEA[n.k.id]));
  }
  function characters() {
    const { el } = h;
    const record = (window.HZ_RECORD || {})[child];
    if (!record || !window.HZ_SHEETS || !window.HZReview) return null;
    const seen = new Map(window.HZReview.status(record).map((c) => [c.ch, c]));
    const chars = window.HZ_SHEETS.levels.filter((l) => l.id <= record.level).map((l) => l.chars).join('');
    return el('section', { class: 'am-box' }, el('h2', {}, '字 Characters on paper'),
      el('p', { class: 'small' }, 'From the worksheet record. Green: written from memory. Yellow: traced. White: not yet.'),
      el('div', { class: 'am-chars' }, ...Array.from(new Set(chars)).map((ch) => {
        const c = seen.get(ch);
        return el('span', { class: c ? (c.learned ? 'wrote' : 'traced') : null }, ch);
      })));
  }

  // ---- backup: a file the grown-up keeps; never put one in a repo ----
  function save() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    const a = h.el('a', { href: url, download: `ability-map-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  function restore() {
    const input = h.el('input', { type: 'file', accept: '.json,application/json' });
    input.addEventListener('change', async () => {
      try {
        const from = JSON.parse(await input.files[0].text());
        IDS.forEach((c) => {
          const have = new Set(data.kids[c].map((e) => [e.t, e.s, e.g, e.v].join()));
          data.kids[c].push(...(from.kids[c] || []).filter((e) => valid(e) && !have.has([e.t, e.s, e.g, e.v].join())));
        });
        store(); draw();
      } catch (e) { window.logError('that file is not an ability map backup'); }
    });
    input.click();
  }

  function draw(keepScroll) {
    const { el, btn } = h;
    const y = window.scrollY;
    const all = nodes(h.skills), next = nextIds(all);
    const chosen = all.find((n) => n.id === sel) || all.find((n) => next.has(n.id)) || all[0];
    sel = chosen.id;
    const key = [['secure', 'can do'], ['growing', 'growing'], ['notyet', 'not yet'], ['fog', 'not seen'], ['secure stale', 'faded'], ['am-nextkey', 'ask next']];
    h.show(el('h1', {}, '🗺️ 能力地图 Ability map'), el('div', { class: 'am-key' }, ...key.map(([c, t]) => el('span', {}, el('i', { class: c }), t))),
      plan(all), grid(all, next), detail(chosen), characters(),
      el('p', { class: 'small' }, 'A few answers are a hint, not a grade.'), window.CheckSync.note(),
      el('div', {}, btn('💾 Save backup', '', save), btn('📂 Restore', '', restore),
        btn('🗑️ Clear this map', 'no', () => { if (confirm(`Clear the whole ${WHO[child][0]} map?`)) { tombstone(child, log()); data.kids[child] = []; marked = []; store(); draw(); } }),
        btn('🏠', '', h.home)));
    document.getElementById('app').classList.add('wide');
    toggle(() => draw());
    if (keepScroll) window.scrollTo(0, y);
  }

  window.AbilityMap = {
    add, remove, toggle,
    get child() { return child; },
    get emoji() { return WHO[child][0]; },
    estimate, askedAt, removedRows, merge,
    labels: LABELS,
    history: byTime,
    forgetRemoved: (sent) => { const ids = new Set(sent.map((r) => r.id)); keepRemoved(removedRows().filter((r) => !ids.has(r.id))); },
    rows: () => [].concat(...IDS.map((c) => data.kids[c].map((e) => row(c, e)))),
    open(helpers) { h = helpers; marked = []; draw(); },
    redraw() { draw(); },
    init(helpers) { h = helpers; }
  };
})();
