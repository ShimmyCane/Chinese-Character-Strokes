'use strict';
// 🚩 on every screen of the check: say what is wrong here (bad audio, translation, wording ...).
// Flags stay on this device and, signed in, go to the family database (zhbh_flags). Never into the repo.
(() => {
  const KEY = 'chinese-check.flags.v1';
  const TAGS = [['audio', '🔇 声音不好 Bad audio'], ['reading', '👂 读音不对 Sounds different'], ['translation', '🔤 翻译不对 Translation off'],
    ['wording', '😬 说法别扭 Awkward wording'], ['answer', '❓ 答案有问题 Wrong answer'], ['other', '💬 别的 Something else']];
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { window.logError('storage is blocked: the flag lasts until the page closes'); } };
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const press = (label, cls, fn) => { const b = make('button', 'btn ' + cls, label); b.type = 'button'; b.addEventListener('click', fn); return b; };

  function open(about) {
    const shade = make('div', 'flag-shade'), box = make('div', 'flag-box');
    const picked = new Set();
    const chips = make('div', 'flag-tags');
    TAGS.forEach(([id, label]) => {
      const c = press(label, '', () => { if (picked.has(id)) picked.delete(id); else picked.add(id); c.setAttribute('aria-pressed', String(picked.has(id))); ok.disabled = !ready(); });
      c.setAttribute('aria-pressed', 'false');
      chips.append(c);
    });
    const note = make('textarea');
    note.setAttribute('aria-label', 'Note'); note.placeholder = '想说什么？ Add a note';
    const ready = () => picked.size > 0 || note.value.trim() !== '';
    note.addEventListener('input', () => { ok.disabled = !ready(); });
    const ok = press('✓ 记下 Save', 'go', () => {
      const t = new Date().toISOString();
      write(read().concat({ id: about.who + '|' + t, t, who: about.who, skill: about.skill, level: about.level, item: about.item,
        voice: about.voice, tags: [...picked].join(','), note: note.value.trim(), version: window.Site.version, sent: false }));
      shade.remove();
      if (window.CheckSync) window.CheckSync.later();
    });
    ok.disabled = true;
    box.append(make('h2', '', '🚩 哪里不对？'), make('p', 'small', [about.item, about.voice ? '声音 ' + about.voice : ''].filter(Boolean).join(' · ')),
      chips, note, ok, press('✕ 取消 Cancel', '', () => shade.remove()));
    shade.append(box);
    document.body.append(shade);
  }

  window.Flag = {
    // `about()` says what is on the screen: { who, skill, level, item, voice }
    button(about) {
      const b = press('🚩', 'flag', () => open(about()));
      b.setAttribute('aria-label', 'Flag a problem');
      return b;
    },
    // the flags made on this device, to read or copy
    list() {
      const all = read();
      if (!all.length) return '';
      const d = make('details', 'adult'), box = make('textarea');
      box.readOnly = true; box.setAttribute('aria-label', 'Flags');
      box.value = all.map((f) => [f.t.slice(0, 10), f.who, f.skill + ' L' + f.level, f.item, f.voice, f.tags, f.note].filter(Boolean).join(' · ')).join('\n');
      d.append(make('summary', '', `🚩 ${all.length} flags`), box);
      return d;
    },
    unsent: () => read().filter((f) => !f.sent),
    sent(ids) { write(read().map((f) => (ids.includes(f.id) ? Object.assign(f, { sent: true }) : f))); }
  };
})();
