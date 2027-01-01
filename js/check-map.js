'use strict';
// The ability map: every answer and tutor mark is kept with its date, for children "a" and "b", on this device only.
// One circle is one skill at one stage. Its colour comes from the last three answers.
(() => {
  const KEY = 'chinese-check.map.v1';
  const STALE_DAYS = 21;
  const LABELS = {
    listen: [['Single words', '🐶'], ['How many, and', '🔢'], ['Who is doing what', '🏃'], ['On, under, in', '📦'], ['Short stories', '📖']],
    speak: [['Names a thing', '🍌'], ['Counts, colours', '🔴'], ['Says an action', '🐸'], ['Says where, why', '❓'], ['Tells a story', '💬']],
    read: [['人 口 三', '人'], ['山 火 月', '山'], ['Two-character words', '小鸟'], ['Short sentences', '。'], ['Longer sentences', '📜']],
    write: [['一 二 十', '一'], ['人 口 大', '大'], ['山 月 水', '水'], ['木 手 羊', '羊'], ['我 爱 家', '家']]
  };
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
  const valid = (e) => e && typeof e.t === 'string' && !Number.isNaN(Date.parse(e.t)) && LABELS[e.s] && Number.isInteger(e.g) && e.g >= 0 && e.g < 5 && [0, 0.5, 1].includes(e.v);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) data = { kids: Object.fromEntries(IDS.map((c) => [c, (saved.kids[c] || []).filter(valid)])) };
  } catch (e) { setTimeout(() => window.logError('the saved ability map could not be read'), 0); }
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { window.logError('storage is blocked: the map lasts until the page closes'); } };

  const log = () => data.kids[child];
  function add(s, g, v, by, q) {
    const e = { t: new Date().toISOString(), s, g, v, by, q };
    log().push(e); store();
    return e;
  }
  function remove(e) {
    const i = log().indexOf(e);
    if (i >= 0) { log().splice(i, 1); store(); }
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
  const nextIds = (all) => new Set(h.skills.map((k) => all.find((n) => n.k === k && (n.st !== 'secure' || n.old))).filter(Boolean).map((n) => n.id));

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
  const TRAIL = 'M50 40 C100 40 100 60 150 60 S200 40 250 40 S300 60 350 60 S400 40 450 40';
  function trail() {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="am-trail" viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true"><path d="${TRAIL}"/></svg>`;
    return t.content.firstChild;
  }
  function grid(all, next) {
    const { el } = h;
    const first = all.find((n) => next.has(n.id));
    const head = el('div', { class: 'am-row am-headrow' }, el('div'), ...[1, 2, 3, 4, 5].map((n) => el('div', { class: 'am-head' }, 'stage ' + n)));
    const rows = h.skills.map((k) => {
      const mine = all.filter((n) => n.k === k);
      const got = mine.filter((n) => n.st === 'secure').length;
      return el('div', { class: 'am-row am-land k-' + k.id }, trail(),
        el('div', { class: 'am-lane' }, el('span', { class: 'badge' }, k.icon), el('small', {}, k.zh + ' ' + got + '/5')),
        ...mine.map((n) => {
          const pips = [0, 1, 2].map((j) => {
            const e = n.list.slice(-3)[j];
            return el('b', { class: e ? { 1: 'y', 0.5: 'h', 0: 'n' }[e.v] : null });
          });
          return el('button', {
            type: 'button', class: 'am-cell' + (sel === n.id ? ' sel' : ''), 'data-node': n.id,
            'aria-label': `${k.en} stage ${n.g + 1}, ${n.label}: ${STATES[n.st]}${n.old ? ', faded' : ''}`, 'aria-pressed': String(sel === n.id),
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
      el('h2', {}, `${n.k.icon} ${n.k.zh} stage ${n.g + 1} · ${n.label}`),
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
      el('p', { class: 'small' }, 'A few answers are a hint, not a grade. Kept on this device only; save a backup to keep it safe.'),
      el('div', {}, btn('💾 Save backup', '', save), btn('📂 Restore', '', restore),
        btn('🗑️ Clear this map', 'no', () => { if (confirm(`Clear the whole ${WHO[child][0]} map?`)) { data.kids[child] = []; marked = []; store(); draw(); } }),
        btn('🏠', '', h.home)));
    document.getElementById('app').classList.add('wide');
    toggle(() => draw());
    if (keepScroll) window.scrollTo(0, y);
  }

  window.AbilityMap = {
    add, remove, toggle,
    get child() { return child; },
    get emoji() { return WHO[child][0]; },
    canDo: (skill) => [0, 1, 2, 3, 4].filter((g) => { const list = of(skill, g); return state(list) === 'secure' && !stale(list); }).length,
    open(helpers) { h = helpers; marked = []; draw(); },
    redraw() { draw(); },
    init(helpers) { h = helpers; }
  };
})();
