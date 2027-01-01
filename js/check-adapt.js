'use strict';
// Adaptive testing: a one-parameter item response model. An item's difficulty is its level (1 to 10);
// the child's ability is estimated on the same scale from every answer, and the next question is asked
// at the level nearest the estimate. Four-picture questions allow for a lucky guess.
(() => {
  const TOP = 10;
  const SLOPE = 1.8;
  const GUESS = { listen: 0.25, read: 0.25, speak: 0, write: 0 };
  const NAMES = ['启蒙 Starter', '幼儿园 Preschool', '学前 Kindergarten', '一年级 Grade 1', '二年级 Grade 2', '三年级 Grade 3',
    '四年级 Grade 4', '五年级 Grade 5', '六年级 Grade 6', '初一 Middle school'];
  const name = (level) => (level < 1 ? '启蒙前 Before level 1' : NAMES[Math.min(level, TOP) - 1]);

  // answers: [{g: level - 1, v: 0 | 0.5 | 1}]; prior: where to start looking
  function estimate(answers, skill, prior) {
    const c = GUESS[skill], grid = [], mean = prior || 3;
    for (let x = 0; x <= 11.001; x += 0.1) grid.push(x);
    let logs = grid.map((x) => -((x - mean) ** 2) / (2 * 4 * 4));
    answers.forEach(({ g, v }) => {
      logs = logs.map((l, i) => {
        const p = c + (1 - c) * (0.02 + 0.96 / (1 + Math.exp(-SLOPE * (grid[i] - (g + 1)))));
        return l + v * Math.log(p) + (1 - v) * Math.log(1 - p);
      });
    });
    const top = Math.max(...logs), w = logs.map((l) => Math.exp(l - top)), sum = w.reduce((a, b) => a + b, 0);
    const theta = grid.reduce((a, x, i) => a + x * w[i], 0) / sum;
    const at = (q) => { let acc = 0; for (let i = 0; i < grid.length; i++) { acc += w[i] / sum; if (acc >= q) return grid[i]; } return 11; };
    const level = (x) => Math.max(0, Math.min(TOP, Math.floor(x + 1e-9)));
    return { theta, level: level(theta), low: level(at(0.1)), high: level(at(0.9)), width: at(0.9) - at(0.1) };
  }

  // enough when the likely range is narrow, or after the most questions we dare ask
  function finished(answers, skill, prior) {
    const most = skill === 'speak' || skill === 'write' ? 10 : 14;
    if (answers.length >= most) return true;
    if (answers.length < 8) return false;
    return estimate(answers, skill, prior).width <= 2.2;
  }

  // where to look next. While every answer is right (or every one wrong), leap two levels to find the edge.
  function aim(answers, skill, prior) {
    if (!answers.length) return prior;
    const theta = estimate(answers, skill, prior).theta;
    if (answers.every((a) => a.v === 1)) return Math.max(theta, Math.max(...answers.map((a) => a.g)) + 3);
    if (answers.every((a) => a.v === 0)) return Math.min(theta, Math.min(...answers.map((a) => a.g)) - 1);
    return theta;
  }

  // the next item: from the level nearest the estimate, the one asked longest ago (or never)
  function pick(bank, theta, used, lastAsked, random) {
    const order = bank.map((_, g) => g).sort((a, b) => Math.abs(a + 1 - theta) - Math.abs(b + 1 - theta));
    for (const g of order) {
      const free = bank[g].filter((it) => !used.has(it));
      if (!free.length) continue;
      const oldest = Math.min(...free.map(lastAsked));
      const among = free.filter((it) => lastAsked(it) === oldest);
      return { g, item: among[Math.floor((random || Math.random)() * among.length)] };
    }
    return null;
  }

  const api = { estimate, finished, aim, pick, name, TOP };
  if (typeof window !== 'undefined') window.Adapt = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
