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
assert.strictEqual(R.pick(R.status(t), 1)[0].ch, '小');   // forgotten comes first
for (const d of ['01-11', '01-25', '02-24', '04-25']) t.reviews.push({ date: '2026-' + d, ok: '大' });
assert.strictEqual(of('大').due, null);                    // kept after five
t.reviews.push({ date: '2026-05-01', forgot: '大' });
assert.strictEqual(of('大').due, '2026-05-04');
assert.strictEqual(R.prompt('爸', ['爸爸'], []), '□□');
assert.strictEqual(R.prompt('二', ['二十', '二月'], ['十']), '□月');
assert.strictEqual(R.clue('只', ['两只'], ['两'], () => 'liǎng'), 'liǎng □');

const all = R.status(rec);
for (const c of all) assert(data.chars[c.ch], 'no worksheet data for ' + c.ch);
for (const s of rec.sheets) assert(['wrote', 'traced'].includes(s.how) && /^\d{4}-\d\d-\d\d$/.test(s.date), 'bad sheet ' + s.code);
console.log(`OK: ${all.length} characters in the record, ${all.filter(c => c.learned).length} ticked`);
