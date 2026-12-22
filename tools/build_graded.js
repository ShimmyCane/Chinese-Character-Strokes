// Sorts the characters in data/graded.json into five graded levels of 200 (G1 easiest) and writes them
// into data/levels.json. Then run tools/build_sheets.js and tools/make_worksheets.js --publish.
//
//   node tools/build_graded.js <node_modules>        (the same packages as tools/build_sheets.js)
//
// data/graded.json is the file to edit, one character a line:
//   ch, py, words (two), cat (category), m (meaning: 1 can be pointed at or acted out, 2 a familiar idea,
//   3 abstract or grammar), u (how everyday: 1 daily, 2 picture books and early school, 3 later school),
//   and rad / struct only where cnchar does not know them.
// The school list (汉字数独, levels 1 to 5) is always included. Difficulty of a character:
//   strokes + 1 if it is built from parts (not 独体) + 2 x (m - 1) + 3 x (u - 1)
// A level also has a limit on strokes (LIMITS), so a hard-to-write character never lands early.
// Within a level the sheets go by category, then by strokes.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const LEVELS_FILE = path.join(root, 'data', 'levels.json');
const SIZE = 200, LIMITS = [7, 9, 11, 13, 99];
const NAMES = ['分级一', '分级二', '分级三', '分级四', '分级五'];
const CATS = 'number time position family people body health feeling animal plant nature weather color food home clothing object school play art action describe place transport work society language'.split(' ');

if (!process.argv[2]) { console.log(fs.readFileSync(__filename, 'utf8').split('\nconst fs')[0]); process.exit(1); }
const modules = path.resolve(process.argv[2]);
const lib = name => require(path.join(modules, name));
const cnchar = lib('cnchar');
cnchar.use(lib('cnchar-radical'));

const list = JSON.parse(fs.readFileSync(path.join(root, 'data', 'graded.json'), 'utf8'));
const data = JSON.parse(fs.readFileSync(LEVELS_FILE, 'utf8'));
data.levels = data.levels.filter(l => l.set !== 'graded');
const school = new Set(data.levels.map(l => l.chars).join(''));

const strokes = ch => JSON.parse(fs.readFileSync(path.join(modules, 'hanzi-writer-data', ch + '.json'), 'utf8')).strokes.length;
const all = list.map(e => {
  const n = strokes(e.ch), parts = (e.struct || cnchar.radical(e.ch)[0].struct || '').startsWith('独体') ? 0 : 1;
  return { ...e, n, score: n + parts + 2 * (e.m - 1) + 3 * (e.u - 1), school: school.has(e.ch) };
});
const missing = [...school].filter(ch => !all.some(e => e.ch === ch));
if (missing.length) { console.log('school characters missing from data/graded.json: ' + missing.join('')); process.exit(1); }
if (all.length < SIZE * LIMITS.length) { console.log(`only ${all.length} characters, ${SIZE * LIMITS.length} needed`); process.exit(1); }

// 1. choose 1000: the school list, then the most everyday and easiest of the rest
const byNeed = (a, b) => b.school - a.school || a.u - b.u || a.score - b.score || a.ch.localeCompare(b.ch, 'zh');
let pool = [...all].sort(byNeed).slice(0, SIZE * LIMITS.length);
// 2. easiest first into levels, within each level's stroke limit
pool.sort((a, b) => a.score - b.score || a.n - b.n || a.u - b.u || a.ch.localeCompare(b.ch, 'zh'));
const levels = LIMITS.map((limit, i) => {
  const take = pool.filter(e => e.n <= limit).slice(0, SIZE);
  if (take.length < SIZE) { console.log(`graded level ${i + 1}: only ${take.length} characters of at most ${limit} strokes`); process.exit(1); }
  const taken = new Set(take.map(e => e.ch));
  pool = pool.filter(e => !taken.has(e.ch));
  return take.sort((a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || a.n - b.n || a.score - b.score);
});

levels.forEach((level, i) => {
  data.levels.push({ id: `G${i + 1}`, name: NAMES[i], set: 'graded', chars: level.map(e => e.ch).join('') });
  for (const e of level) {   // school characters keep what levels.json says (gaps are filled); others follow graded.json
    const c = data.chars[e.ch] || (data.chars[e.ch] = {});
    if (!e.school || !c.py) c.py = e.py;
    if (!e.school || !c.words || !c.words.length) c.words = e.words;
    for (const k of ['rad', 'struct']) if (e[k]) c[k] = e[k];   // only where cnchar has none
  }
  const n = level.map(e => e.n);
  console.log(`G${i + 1}: ${level.length} characters, strokes ${Math.min(...n)} to ${Math.max(...n)}, average ${(n.reduce((a, b) => a + b, 0) / n.length).toFixed(1)}, ${level.filter(e => e.school).length} from the school list`);
});

const j = v => JSON.stringify(v);
fs.writeFileSync(LEVELS_FILE, `{\n "levels": [\n${data.levels.map(l => '  ' + j(l)).join(',\n')}\n ],\n "chars": {\n${Object.entries(data.chars).map(([k, v]) => `  ${j(k)}: ${j(v)}`).join(',\n')}\n }\n}\n`);
