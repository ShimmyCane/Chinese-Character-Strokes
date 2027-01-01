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
// simulated test-takers climb from level 1 in rounds of ten
for (const skill of Object.keys(ITEMS)) {
  const guess = skill === 'listen' || skill === 'read' ? 0.25 : 0;
  for (let truth = 0; truth <= A.TOP; truth++) {
    let error = 0, total = 0;
    const runs = 200;
    for (let r = 0; r < runs; r++) {
      const answers = [], used = new Set();
      let at = 0;
      for (let q = 0; q < A.ROUND * 2; q++) {
        const next = A.pick(ITEMS[skill], at + 1, used, () => 0, random);
        if (q === 0) assert.strictEqual(next.g, 0, 'starts at the basics');
        used.add(next.item);
        const v = (next.g + 1 <= truth ? random() < 0.95 : random() < guess) ? 1 : 0;
        answers.push({ g: next.g, v });
        at = A.step(next.g, v);
      }
      const level = A.estimate(answers.slice(-30), skill).level;
      total += level; error += Math.abs(level - truth);
    }
    const off = error / runs;
    if (process.env.SHOW) console.log(skill, truth, 'mean', (total / runs).toFixed(1), 'off', off.toFixed(2));
    assert(off <= (guess ? 1.3 : 0.9), `${skill} level ${truth}: off by ${off.toFixed(2)} after two rounds`);
  }
}
console.log('OK: question bank and adaptive test');
