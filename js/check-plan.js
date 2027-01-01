'use strict';
// Two things built on research/curriculum/: the character count (how many characters someone can read,
// by sampling from the most common ones) and the plan (where each person is, and what to do next).
(() => {
  // running totals a level asks for (research/curriculum/ladder.md): [read, write]
  const TARGETS = [[50, 10], [150, 50], [400, 150], [900, 400], [1600, 800], [2000, 1200], [2500, 1600], [2800, 2100], [3000, 2500], [3500, 2500]];
  const EACH = 6;             // characters sampled from each band
  const GAP = 30 * 60 * 1000; // answers closer together than this are one sitting
  const GOAL = 3000;
  const SKIP = '亵奸淫嫖娼妓臀屌肏尻屄尸';
  const PHASES = [
    { id: 'A', name: '开口 Talk first', upTo: 3, week: ['Every day: a story and talk in Chinese; give two-step instructions; ask the child to tell it back.', 'Read along with picture books; point at the characters you know.', 'Twice a week: one worksheet, saying each stroke aloud.'] },
    { id: 'B', name: '识字 Characters', upTo: 5, week: ['Every day: 15 minutes of talk (ask why and how), 15 minutes reading aloud, 10 minutes of characters.', 'Twice a week: a root-family sheet, and review what is due (3, 7, 14, 30, 60 days).', 'One long story, film or game in Chinese.'] },
    { id: 'C', name: '阅读 Reading', upTo: 7, week: ['Every day: silent reading from a chapter book; retell one part aloud.', 'Twice a week: a paragraph, growing to 300 characters; look words up.', 'Learn a poem or idiom a week by heart; give an opinion with two reasons.'] },
    { id: 'D', name: '表达 Expression', upTo: 13, week: ['A novel-length book a term; news once a week.', 'A composition of 400 characters or more a week.', 'A short speech or a debate, taking both sides.'] }
  ];
  const ranks = () => Array.from(window.CHAR_RANKS || '');
  const bands = () => TARGETS.map(([upTo], i) => ranks().slice(i ? TARGETS[i - 1][0] : 0, upTo).filter((c) => !SKIP.includes(c)));

  // the latest sitting of the count
  function sitting() {
    const list = window.AbilityMap.history('chars');
    let i = list.length - 1;
    while (i > 0 && Date.parse(list[i].t) - Date.parse(list[i - 1].t) < GAP) i--;
    return list.slice(Math.max(i, 0));
  }
  // characters read, from the share known in each band sampled; bands not reached count as none
  function count() {
    const done = sitting();
    if (!done.length) return null;
    let total = 0, spread = 0;
    for (let g = 0; g < TARGETS.length; g++) {
      const mine = done.filter((e) => e.g === g);
      if (!mine.length) continue;
      const size = TARGETS[g][0] - (g ? TARGETS[g - 1][0] : 0), p = mine.reduce((a, e) => a + e.v, 0) / mine.length;
      total += size * p;
      spread += size * size * ((p * (1 - p)) / mine.length + 0.003);
    }
    const round = (x) => Math.round(x / 10) * 10;
    return { n: round(total), give: round(Math.sqrt(spread)), asked: done.length, t: done[done.length - 1].t };
  }

  let h = null;
  function probe() {
    const { el, btn, show, home } = h;
    const all = bands(), asked = [];
    let g = 0, queue = [];
    const draw = (band) => all[band].slice().sort(() => Math.random() - 0.5).slice(0, EACH);
    queue = draw(0);
    function ask() {
      const ch = queue[0];
      window.AbilityMap.toggle(null);
      show(el('div', { class: 'qhead k-read' }, window.Art.head(window.AbilityMap.emoji), el('h2', {}, '🔢 认字量'), el('div', { class: 'count' }, `第 ${asked.length + 1} 个`)),
        el('div', { class: 'stagebox one', id: 'probe' }, ch),
        el('p', { class: 'small' }, 'Say it aloud and use it in a word. The grown-up marks it.'),
        el('div', {}, btn('✓ 认识 knows it', 'go', () => answer(1)), btn('✗ 不认识 not yet', 'no', () => answer(0))),
        el('div', {}, btn('↩︎', '', back), btn('⏹ 停 Stop here', '', done), btn('🏠', '', home)));
    }
    function answer(v) {
      const ch = queue.shift();
      asked.push({ g, ch, v, entry: window.AbilityMap.add('chars', g, v, 'check', ch) });
      if (queue.length) return ask();
      const known = asked.filter((a) => a.g === g).reduce((a, x) => a + x.v, 0);
      if (known <= 1 || g === all.length - 1) return done();
      g += 1; queue = draw(g); ask();
    }
    function back() {
      const last = asked.pop();
      if (!last) return home();
      window.AbilityMap.remove(last.entry);
      if (last.g !== g) { g = last.g; queue = []; }
      queue.unshift(last.ch); ask();
    }
    function done() {
      const c = count();
      if (!c) return home();
      show(window.Art.cheer(window.AbilityMap.emoji), el('h1', {}, `认识大约 ${c.n} 个字`),
        el('p', { class: 'small' }, `About ${c.n} characters, give or take ${c.give}, from ${c.asked} sampled. The goal is ${GOAL}.`),
        btn('📅 计划 Plan', 'go', plan), btn('🏠', '', home), window.CheckSync.note());
    }
    ask();
  }

  // the characters to learn next: missed ones first, then the most common not yet seen, from where the count thins out
  function nextChars(howMany) {
    const latest = new Map(window.AbilityMap.history('chars').map((e) => [e.q, e.v]));
    const c = count(), list = ranks();
    const from = c ? Math.max(0, Math.floor(c.n * 0.7)) : 0;
    const missed = list.filter((ch) => latest.get(ch) === 0);
    const more = list.slice(from).filter((ch) => !latest.has(ch) && !SKIP.includes(ch));
    return Array.from(new Set(missed.concat(more))).slice(0, howMany);
  }

  const OPTS = 'chinese-check.plan.v1';
  const options = () => { try { return Object.assign({ years: 8, write: 2500 }, JSON.parse(localStorage.getItem(OPTS) || '{}')); } catch (e) { return { years: 8, write: 2500 }; } };
  const keep = (o) => { try { localStorage.setItem(OPTS, JSON.stringify(o)); } catch (e) { window.logError('storage is blocked'); } };

  function facts() {
    const map = window.AbilityMap, c = count(), o = options();
    const skills = h.skills.map((s) => ({ s, e: map.estimate(s.id) }));
    const read = skills.find((x) => x.s.id === 'read').e;
    // reading decides the phase: from the reading test, or from the character count
    const level = read ? read.level : c ? TARGETS.filter(([n]) => n <= c.n).length : null;
    const phase = level === null ? null : PHASES.find((p) => Math.min(level + 1, 9) <= p.upTo);
    const target = c ? TARGETS.find(([n]) => n > c.n) || TARGETS[TARGETS.length - 1] : null;
    const weekly = c ? Math.max(0, Math.ceil((GOAL - c.n) / (o.years * 52))) : null;
    return { c, o, skills, level, phase, target, weekly };
  }

  function plan() {
    const { el, btn, show, home } = h;
    const f = facts();
    const sheets = new Set((window.HZ_SHEETS ? window.HZ_SHEETS.levels : []).flatMap((l) => Array.from(l.chars)));
    const labels = window.AbilityMap.labels;
    const choose = (key, list) => el('div', { class: 'seg' }, ...list.map(([v, t]) =>
      el('button', { type: 'button', class: 'site-btn', 'aria-pressed': String(f.o[key] === v), onclick: () => { keep(Object.assign(f.o, { [key]: v })); plan(); } }, t)));
    const rows = f.skills.map(({ s, e }) => {
      const next = e ? Math.min(e.level, window.Adapt.TOP - 1) : null;
      return el('tr', {}, el('th', {}, s.icon + ' ' + s.zh), el('td', {}, e ? `L${e.level} ${window.Adapt.name(e.level)}` : 'not tested'),
        el('td', {}, e ? `${labels[s.id][next][0]} (L${next + 1})` : 'take a round'));
    });
    const chars = nextChars(f.weekly ? Math.min(Math.max(f.weekly, 5), 15) : 10);
    const words = ['Plan ' + window.AbilityMap.emoji + ', ' + new Date().toISOString().slice(0, 10)]
      .concat(f.skills.map(({ s, e }) => `${s.en}: ${e ? 'level ' + e.level : 'not tested'}`))
      .concat([f.c ? `Reads about ${f.c.n} characters (±${f.c.give}); ${f.weekly} new a week reaches ${GOAL} in ${f.o.years} years; handwriting goal ${f.o.write}.` : 'Character count not taken.',
        f.phase ? `Phase ${f.phase.id} ${f.phase.name}` : '', 'Next characters: ' + chars.join(' ')]).filter(Boolean).join('\n');
    const box = el('textarea', { readonly: '', 'aria-label': 'Plan text' });
    box.value = words;
    show(el('h1', {}, '📅 计划 Plan · ' + window.AbilityMap.emoji),
      el('section', { class: 'am-box' }, el('h2', {}, '现在 Where you are'),
        el('table', {}, el('tr', {}, el('th', {}, 'Skill'), el('th', {}, 'Now'), el('th', {}, 'Work on')), ...rows)),
      el('section', { class: 'am-box' }, el('h2', {}, '字 Characters'),
        f.c ? el('p', {}, el('strong', {}, `约 ${f.c.n} 个`), ` read now (±${f.c.give}). Next mark: ${f.target[0]}. Goal: ${GOAL}.`) : el('p', {}, 'Not counted yet.'),
        f.c ? el('div', { class: 'bar', role: 'img', 'aria-label': `${f.c.n} of ${GOAL}` }, el('i', { style: `width:${Math.min(100, (f.c.n / GOAL) * 100)}%` })) : null,
        btn('🔢 认字量 Count again', f.c ? '' : 'go', probe),
        el('p', { class: 'small' }, 'Years to reach the goal'), choose('years', [[6, '6'], [8, '8'], [10, '10']]),
        el('p', { class: 'small' }, 'Handwriting goal'), choose('write', [[2500, '写 2500 (school)'], [1200, '写 1200 (read first)']]),
        f.c ? el('p', {}, `About ${f.weekly} new characters a week.`) : null),
      el('section', { class: 'am-box' }, el('h2', {}, f.phase ? `这个星期 This week · ${f.phase.id} ${f.phase.name}` : '这个星期 This week'),
        f.phase ? el('ul', {}, ...f.phase.week.map((t) => el('li', {}, t))) : el('p', {}, 'Take a reading round or the character count first.')),
      el('section', { class: 'am-box' }, el('h2', {}, '下一批字 Learn next'),
        el('div', { class: 'am-chars next' }, ...chars.map((ch) => (sheets.has(ch) ? el('a', { href: './sheet.html?ch=' + encodeURIComponent(ch) }, ch) : el('span', {}, ch)))),
        el('p', { class: 'small' }, 'Missed ones first, then the most common. Underlined ones have a worksheet. Most common is not the same as easiest: teach them in words and sentences.')),
      box, btn('📄 Copy the plan', 'go', () => {
        box.select();
        if (navigator.clipboard) navigator.clipboard.writeText(box.value).catch(() => window.logError('copy failed: select the text by hand'));
      }),
      btn('🗺️ 能力地图 Ability map', '', h.map), btn('🏠', '', home), window.CheckSync.note());
    window.AbilityMap.toggle(plan);
  }

  window.Plan = {
    open(helpers) { h = helpers; plan(); },
    count(helpers) { h = helpers; probe(); },
    counted: count, TARGETS
  };
})();
