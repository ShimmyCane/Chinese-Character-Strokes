// The adaptive engine with simulated test-takers, and the question bank: node tools/test_check_adapt.js
const assert = require('assert');
global.window = {};
require('../js/check-items.js');
require('../data/check-strokes.js');
const A = require('../js/check-adapt.js');
const { ITEMS, CHECK_STROKES } = window;

for (const skill of Object.keys(ITEMS)) {
  assert.strictEqual(ITEMS[skill].length, A.TOP, skill);
  ITEMS[skill].forEach((level, g) => assert(level.length >= 5, `${skill} level ${g + 1} has too few items`));
  ITEMS[skill].flat().forEach((it) => { if (it.c) assert(it.c.length >= 3 && it.c.length <= 4); });
}
ITEMS.write.flat().forEach((it) => assert(CHECK_STROKES[it.ch] && it.cue.includes(it.ch), 'write ' + it.ch));

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const skill of Object.keys(ITEMS)) {
  const guess = skill === 'listen' || skill === 'read' ? 0.25 : 0;
  for (let truth = 0; truth <= A.TOP; truth++) {
    let total = 0, error = 0, asked = 0;
    const runs = 200;
    for (let r = 0; r < runs; r++) {
      const answers = [], used = new Set();
      while (!A.finished(answers, skill, 3)) {
        const q = A.pick(ITEMS[skill], A.aim(answers, skill, 3), used, () => 0, random);
        if (!q) break;
        used.add(q.item);
        const right = q.g + 1 <= truth ? random() < 0.95 : random() < guess;
        answers.push({ g: q.g, v: right ? 1 : 0 });
      }
      const level = A.estimate(answers, skill, 3).level;
      total += level; error += Math.abs(level - truth); asked += answers.length;
    }
    const mean = total / runs, off = error / runs;
    if (process.env.SHOW) console.log(skill, truth, 'mean', mean.toFixed(1), 'off', off.toFixed(2), 'asked', (asked / runs).toFixed(1));
    assert(off <= (guess ? 1.3 : 0.9), `${skill} level ${truth}: off by ${off.toFixed(2)} on average (mean ${mean.toFixed(1)})`);
  }
}
console.log('OK: question bank and adaptive test');
