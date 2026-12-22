// Builds data/sheets.js (what sheet.html and tools/make_worksheets.js draw) from data/levels.json.
//
// data/levels.json is the file to edit: the levels, and for each character its pinyin (py), two words (words),
// a look-alike (like), a writing tip (tip) and a sentence (say). Everything else is looked up:
//   stroke shapes and order  hanzi-writer-data (Make Me a Hanzi, Arphic Public License)
//   stroke names, 部首, 结构  cnchar, cnchar-order, cnchar-radical (MIT)
// See research/stroke-order.md for the stroke rules and for why the name fixes below are needed.
//
// Get the packages once (any folder outside the project):
//   npm install --prefix ~/hz-data hanzi-writer-data@2.0.1 cnchar@3.2.6 cnchar-order@3.2.6 cnchar-radical@3.2.6
// Run from the project folder:
//   node tools/build_sheets.js ~/hz-data/node_modules
//   node tools/build_sheets.js ~/hz-data/node_modules --sudoku ../Chinese-Character-Sudoku
// --sudoku re-reads levels 1 and 2 from the Sudoku game and fills in py and words for new characters.
// Hand edits in data/levels.json are kept.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const LEVELS_FILE = path.join(root, 'data', 'levels.json');

// cnchar gives one name to some pairs of strokes. These pick the right one (checked on levels 1 and 2).
const SHU_WAN = '四西酒';          // here the stroke is 竖弯 (round); everywhere else it is 竖折 (sharp)
const ZHE_WAN_GOU = '九几吃亮';    // 几 and 乙 end in 横折弯钩; 风 and 飞 keep 横斜钩
const NAME_FIX = { '饭': { 2: '横钩' } };   // character -> { stroke number: name }, where no rule fits

const length = pts => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

function strokeName(ch, raw, median, radical, number) {
  if (NAME_FIX[ch] && NAME_FIX[ch][number]) return NAME_FIX[ch][number];
  if (raw === '点2') return '点';
  if (raw === '横撇|横钩') {        // 横钩 has a short tail after its corner, 横撇 a long one
    let corner = 0;
    median.forEach((p, i) => { if (p[0] > median[corner][0]) corner = i; });
    return length(median.slice(corner)) / length(median) < 0.3 ? '横钩' : '横撇';
  }
  if (raw === '斜钩|卧钩') {        // 卧钩 lies down (wider than tall)
    const xs = median.map(p => p[0]), ys = median.map(p => p[1]);
    return Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys) ? '卧钩' : '斜钩';
  }
  if (raw === '横折折折钩|横撇弯钩') return radical === '阝' ? '横撇弯钩' : '横折折折钩';
  if (raw === '竖弯') return SHU_WAN.includes(ch) ? '竖弯' : '竖折';
  if (raw === '横斜钩') return ZHE_WAN_GOU.includes(ch) ? '横折弯钩' : '横斜钩';
  return raw;
}

// two words for a character: words starting with it, made of level characters, come first
function pickWords(ch, phrases, inLevels) {
  return phrases.filter(w => w.includes(ch))
    .map((w, i) => ({ w, i, s: (inLevels.has(w[0]) && inLevels.has(w[1]) ? 0 : 2) + (w[0] === ch ? 0 : 1) }))
    .sort((a, b) => a.s - b.s || a.i - b.i).slice(0, 2).map(x => x.w);
}

function importSudoku(data, repo) {
  const read = f => JSON.parse(fs.readFileSync(path.join(repo, 'assets', f), 'utf8'));
  const bank = read('characters.json'), phrases = read('phrases.json').phrases;
  const table = Object.entries(bank.categories).find(([k]) => k.startsWith('第4级总字表'))[1];   // 240 characters, in order
  data.levels.forEach(l => { l.chars = table.slice((l.id - 1) * 60, l.id * 60); });
  const inLevels = new Set(data.levels.map(l => l.chars).join(''));
  for (const ch of inLevels) {
    const c = data.chars[ch] || (data.chars[ch] = {});
    if (!c.py) c.py = bank.chars[ch][0];
    if (!c.words) c.words = pickWords(ch, phrases, inLevels);
  }
}

// one character per line, so the file stays easy to edit by hand
function writeLevels(data) {
  const j = v => JSON.stringify(v);
  const levels = data.levels.map(l => '  ' + j(l)).join(',\n');
  const chars = Object.entries(data.chars).map(([k, v]) => `  ${j(k)}: ${j(v)}`).join(',\n');
  fs.writeFileSync(LEVELS_FILE, `{\n "levels": [\n${levels}\n ],\n "chars": {\n${chars}\n }\n}\n`);
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--sudoku');
  const sudoku = at >= 0 ? args.splice(at, 2)[1] : null;
  if (!args[0]) { console.log(fs.readFileSync(__filename, 'utf8').split('\nconst fs')[0]); process.exit(1); }
  const modules = path.resolve(args[0]);
  const lib = name => require(path.join(modules, name));
  const cnchar = lib('cnchar');
  cnchar.use(lib('cnchar-order'), lib('cnchar-radical'));

  const data = JSON.parse(fs.readFileSync(LEVELS_FILE, 'utf8'));
  if (sudoku) { importSudoku(data, sudoku); writeLevels(data); }

  const out = { levels: data.levels, chars: {} };
  const problems = [];
  for (const ch of new Set(data.levels.map(l => l.chars).join(''))) {
    const file = path.join(modules, 'hanzi-writer-data', ch + '.json');
    const c = data.chars[ch];
    if (!fs.existsSync(file)) { problems.push(`${ch}: no stroke data`); continue; }
    if (!c || !c.py) { problems.push(`${ch}: no pinyin in data/levels.json`); continue; }
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const info = cnchar.radical(ch)[0];
    const rad = c.rad || info.radical;
    const raw = cnchar.stroke(ch, 'order', 'name')[0];
    if (raw.length !== d.strokes.length) { problems.push(`${ch}: ${raw.length} stroke names but ${d.strokes.length} strokes`); continue; }
    out.chars[ch] = {
      py: c.py, words: c.words || [], like: c.like || '', tip: c.tip || '', say: c.say || '',
      rad, struct: (c.struct || info.struct).replace('结构', ''),
      names: raw.map((n, i) => strokeName(ch, n, d.medians[i], rad, i + 1)),
      strokes: d.strokes, medians: d.medians,
    };
  }
  fs.writeFileSync(path.join(root, 'data', 'sheets.js'),
    '// Generated by tools/build_sheets.js from data/levels.json. Edit the JSON, not this file.\n' +
    '// Stroke shapes: hanzi-writer-data (Arphic Public License, see assets/ARPHICPL.TXT).\n' +
    'globalThis.HZ_SHEETS = ' + JSON.stringify(out) + ';\n');
  console.log(`${out.levels.length} levels, ${Object.keys(out.chars).length} characters -> data/sheets.js`);
  if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
}

main();
