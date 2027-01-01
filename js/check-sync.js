'use strict';
// Keeps the ability map in the family database (table zhbh_answers) when signed in, so results can be
// read there and follow the family between devices. Signed out, everything stays on this device.
// Only the emoji, skill, level, score, question, voice and time are sent (and flags with their note):
// never names, writing or recordings.
(() => {
  const TABLE = '/rest/v1/zhbh_answers';
  let timer = null, busy = false, again = false, status = 'out';
  const text = () => ({
    out: '📱 Results stay on this device. Sign in (⚙️ → 家庭登入) to save them to the family database.',
    wait: '☁️ Saving to the family database…',
    ok: '☁️ Saved to the family database.',
    fail: '⚠️ Not saved to the family database yet. They are safe on this device and will be sent next time.'
  })[status];
  function note() {
    const p = document.createElement('p');
    p.className = 'small sync'; p.textContent = text();
    return p;
  }
  function set(s) { status = s; document.querySelectorAll('.sync').forEach((p) => { p.textContent = text(); }); }

  async function run() {
    const family = window.Family;
    if (!family || !family.signedIn()) return set('out');
    if (busy) { again = true; return; }
    busy = true; set('wait');
    try {
      const map = window.AbilityMap;
      const send = async (rows, prefer) => {
        for (let i = 0; i < rows.length; i += 200) {
          const part = rows.slice(i, i + 200);
          try { await family.fetch('POST', TABLE, part, prefer); } catch (e) {
            // a database without the voice column yet (supabase/005) still takes the answers
            await family.fetch('POST', TABLE, part.map(({ voice, ...rest }) => rest), prefer);
          }
        }
      };
      const gone = map.removedRows();
      await send(gone, 'resolution=merge-duplicates');
      map.forgetRemoved(gone);
      await send(map.rows(), 'resolution=ignore-duplicates');
      const all = [];
      for (let from = 0; ; from += 1000) {
        const page = await family.fetch('GET', TABLE + '?select=*&order=answered_at,id&limit=1000&offset=' + from);
        all.push(...page);
        if (page.length < 1000) break;
      }
      if (map.merge(all)) document.dispatchEvent(new Event('check-synced'));
      const flags = window.Flag.unsent();
      if (flags.length) {
        await family.fetch('POST', '/rest/v1/zhbh_flags', flags.map((f) => ({ id: f.id, who: f.who, skill: f.skill, level: f.level, item: f.item,
          voice: f.voice, tags: f.tags, note: f.note, version: f.version, flagged_at: f.t })), 'resolution=ignore-duplicates');
        window.Flag.sent(flags.map((f) => f.id));
      }
      set('ok');
    } catch (e) {
      set('fail'); window.logError('family database: ' + e.message);
    } finally {
      busy = false;
      if (again) { again = false; later(); }
    }
  }
  function later() { clearTimeout(timer); timer = setTimeout(run, 1500); }

  window.addEventListener('load', () => setTimeout(run, 0));
  window.addEventListener('online', later);
  document.addEventListener('family-changed', later);
  window.CheckSync = { later, note };
})();
