// Checks the recorded lines: node tools/test_voice.js
// every line in data/voice.js is still said by the check and has all six takes; no stray files
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.join(__dirname, '..');
global.window = {};
require(path.join(root, 'js/check-items.js'));
require(path.join(root, 'data/voice.js'));
const { ITEMS, TALK, VOICE_CLIPS } = window;
const said = new Set([...ITEMS.listen.flat().flatMap((i) => [i.say, ...i.c.map((c) => c.t)]), ...ITEMS.speak.flat().map((i) => i.ask),
  ...ITEMS.write.flat().map((i) => i.cue || i.ch), ...TALK.map((t) => t.ask)]);
const ids = Object.values(VOICE_CLIPS).map((id) => id + '.mp3').sort();
Object.keys(VOICE_CLIPS).forEach((line) => assert(said.has(line), 'not said any more, run tools/build_voice.py: ' + line));
assert.deepStrictEqual([...said].filter((l) => l && !VOICE_CLIPS[l]), [], 'lines with no recording: run tools/build_voice.py');
for (const take of ['6a', '6b', '6c', '6d', '6e', '6f']) {
  assert.deepStrictEqual(fs.readdirSync(path.join(root, 'audio/v', take)).sort(), ids, take + ': run tools/build_voice.py');
}
console.log(`OK: ${ids.length} recorded lines, six takes each`);
