// Checks the review rule and the record: node tools/test_review.js
const assert = require('assert');
const path = require('path');
const R = require('../js/review-core.js');
require(path.join(__dirname, '..', 'data', 'sheets.js'));
require(path.join(__dirname, '..', 'data', 'record.js'));
const data = globalThis.HZ_SHEETS, rec = globalThis.HZ_RECORD;

const t = { sheets: [{ date: '2026-01-01', code: 'a', how: 'wrote', chars: '大小' }, { date: '2026-01-01', code: 'b', how: 'traced', chars: '工' }], reviews: [] };
const of = ch => R.status(t).find(c => c.ch === ch);
assert.strictEqual(of('大').due, '2026-01-04');
assert.strictEqual(of('工').learned, null);
assert.strictEqual(of('工').due, null);
t.reviews.push({ date: '2026-01-04', ok: '大', forgot: '小' });
assert.strictEqual(of('大').due, '2026-01-11');
assert.strictEqual(of('小').due, '2026-01-07');
// no finished worksheet on record: a result from a weekly sheet still counts
const w = R.status({ sheets: [], reviews: [{ date: '2026-01-04', ok: '云', forgot: '饭' }] });
assert.strictEqual(w.find(c => c.ch === '云').due, '2026-01-07');
assert.strictEqual(w.find(c => c.ch === '饭').last, 'forgot');
assert.strictEqual(w.find(c => c.ch === '饭').learned, null);
assert.strictEqual(R.pick(R.status(t), 1)[0].ch, '小');   // forgotten comes first
for (const d of ['01-11', '01-25', '02-24', '04-25']) t.reviews.push({ date: '2026-' + d, ok: '大' });
assert.strictEqual(of('大').due, null);                    // kept after five
t.reviews.push({ date: '2026-05-01', forgot: '大' });
assert.strictEqual(of('大').due, '2026-05-04');
assert.strictEqual(R.prompt('爸', ['爸爸'], []), '□□');
assert.strictEqual(R.prompt('二', ['二十', '二月'], ['十']), '□月');
assert.strictEqual(R.clue('只', ['两只'], ['两'], () => 'liǎng'), 'liǎng □');

for (const [id, child] of Object.entries(rec)) {
  const all = R.status(child);
  assert(child.level >= 1 && child.level <= 5, 'level of ' + id);
  for (const c of all) assert(data.chars[c.ch], 'no worksheet data for ' + c.ch);
  for (const s of child.sheets) assert(['wrote', 'traced'].includes(s.how) && /^\d{4}-\d\d-\d\d$/.test(s.date), 'bad sheet ' + s.code);
  console.log(`OK: ${id}: level ${child.level}, ${all.length} characters in the record, ${all.filter(c => c.learned).length} ticked`);
}

// the weekly sheets: every week for both children has a page, inside the child's level
const W = require('../js/weekly.js');
require(path.join(__dirname, '..', 'data', 'weekly.js'));
for (const [id, child] of Object.entries(rec)) {
  for (let n = 0; n < 12; n++) {
    const p = W.plan(globalThis.HZ_WEEKLY, data, child, R.status(child), n, id === 'b' ? 1 : 0);
    assert(p.does.length >= 2 && p.fill.length === 3 && p.order.length === 2, `week ${n} of ${id} is short`);
    for (const ch of p.tested) assert(W.levels(data)[ch] <= child.level, `week ${n} of ${id} asks ${ch}, above level ${child.level}`);
  }
}
// a forgotten character comes back in the fill-in lines
const s0 = globalThis.HZ_WEEKLY.sentences.filter(s => W.levels(data)[s.blank] <= 3)[0].blank;
const p = W.plan(globalThis.HZ_WEEKLY, data, rec.b, [{ ch: s0, last: 'forgot' }], 0, 0);
assert(p.fill.some(s => s.blank === s0), 'forgotten ' + s0 + ' did not come back');
console.log('OK: weekly sheets');
