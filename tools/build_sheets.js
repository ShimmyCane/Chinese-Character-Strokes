// Builds data/sheets.js (what sheet.html and tools/make_worksheets.js draw) from data/levels.json.
//
// data/levels.json is the file to edit: the levels, and for each character its pinyin (py), two words (words),
// a look-alike (like), a writing tip (tip) and a sentence (say). Only the character is required: missing
// pinyin is filled in and listed for checking. Everything else is looked up:
//   stroke shapes and order  hanzi-writer-data (Make Me a Hanzi, Arphic Public License)
//   stroke names, 部首, 结构  cnchar, cnchar-order, cnchar-radical (MIT)
// See research/stroke-order.md for the stroke rules and for why the name fixes below are needed.
//
// Get the packages once (any folder outside the project):
//   npm install --prefix ~/hz-data hanzi-writer-data@2.0.1 cnchar@3.2.6 cnchar-order@3.2.6 cnchar-radical@3.2.6
// Run from the project folder:
//   node tools/build_sheets.js ~/hz-data/node_modules
//   node tools/build_sheets.js ~/hz-data/node_modules --add 婆医耳 --level 5
//   node tools/build_sheets.js ~/hz-data/node_modules --add new.json --level 6 --name 第六级
//   node tools/build_sheets.js ~/hz-data/node_modules --sudoku ../Chinese-Character-Sudoku
// --add puts new characters at the end of a level (made if it is not there). new.json is a list, and only
// "char" is required:  [{"char":"工","pinyin":"gōng","radical":"工","structure":"独体","similar":"土",
//                        "tip":"…","words":["工人","木工"],"sentence":"…"}]
// --sudoku re-reads the five levels from the Sudoku game and fills in py and words for new characters.
// Hand edits in data/levels.json are kept.
// Also writes worksheets.json, the list of sheets that other apps read.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const LEVELS_FILE = path.join(root, 'data', 'levels.json');

// cnchar gives one name to some pairs of strokes. These pick the right one (checked on levels 1 to 5).
const SHU_WAN = '四西酒';          // here the stroke is 竖弯 (round); everywhere else it is 竖折 (sharp)
const ZHE_WAN_GOU = '九几吃亮机';  // 几 and 乙 end in 横折弯钩; 气, 风 and 飞 keep 横斜钩
const NAME_FIX = { '欢': { 4: '横钩' } };   // character -> { stroke number: name }, where no rule fits

const length = pts => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);

function strokeName(ch, raw, median, radical, number, strokes) {
  if (NAME_FIX[ch] && NAME_FIX[ch][number]) return NAME_FIX[ch][number];
  if (raw === '点2') return '点';
  if (raw === '横撇|横钩') {        // 横钩 has a short tail after its corner, 横撇 a long one
    // the second stroke of 饣 and of 欠 is a 横钩 although its tail is long
    if ((radical === '饣' && number === 2) || (radical === '欠' && number === strokes.length - 2)) return '横钩';
    let corner = 0;
    median.forEach((p, i) => { if (p[0] > median[corner][0]) corner = i; });
    return length(median.slice(corner)) / length(median) < 0.3 ? '横钩' : '横撇';
  }
  if (raw === '斜钩|卧钩') {        // 卧钩 lies down (wider than tall)
    const xs = median.map(p => p[0]), ys = median.map(p => p[1]);
    return Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys) ? '卧钩' : '斜钩';
  }
  if (raw === '横折折折钩|横撇弯钩') return strokes[number] === '竖' ? '横撇弯钩' : '横折折折钩';   // 阝 is followed by its 竖
  if (raw === '横折折|横折弯') return '横折弯';      // 朵, 没, 船
  if (raw === '竖折撇|竖折折') return '竖折撇';      // 专, 转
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

// the Sudoku game's five levels: 1 to 4 are 60 each from the 第4级 table, 5 is its level5Chars
function importSudoku(data, repo) {
  const read = f => JSON.parse(fs.readFileSync(path.join(repo, 'assets', f), 'utf8'));
  const bank = read('characters.json'), game = read('phrases.json');
  const table = Object.entries(bank.categories).find(([k]) => k.startsWith('第4级总字表'))[1];   // 240 characters, in order
  [1, 2, 3, 4, 5].forEach(id => {
    const chars = id === 5 ? game.level5Chars : table.slice((id - 1) * 60, id * 60);
    const level = data.levels.find(l => l.id === id);
    if (level) level.chars = chars;
    else data.levels.push({ id, name: `第${'一二三四五'[id - 1]}级`, chars });
  });
  data.levels.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const inLevels = new Set(data.levels.filter(l => l.set !== 'graded').map(l => l.chars).join(''));
  for (const ch of inLevels) {
    const c = data.chars[ch] || (data.chars[ch] = {});
    if (!c.py && bank.chars[ch]) c.py = bank.chars[ch][0];
    if (!c.words) c.words = pickWords(ch, game.phrases, inLevels);
  }
}

// new characters: a string of them, or a JSON file (the shape is in the header above)
function addChars(data, what, id, name) {
  const list = fs.existsSync(what) ? JSON.parse(fs.readFileSync(what, 'utf8'))
    : [...what].filter(ch => /\p{Script=Han}/u.test(ch)).map(char => ({ char }));
  if (!list.length) throw new Error('nothing to add in ' + what);
  let level = data.levels.find(l => l.id === id);
  if (!level) {
    level = { id, name: name || `第${'零一二三四五六七八九十'[id] || id}级`, chars: '' };
    data.levels.push(level);
    data.levels.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }
  for (const item of list) {
    const c = data.chars[item.char] || (data.chars[item.char] = {});
    const given = { py: item.pinyin, words: item.words, like: item.similar, tip: item.tip, say: item.sentence, rad: item.radical, struct: item.structure };
    for (const [key, value] of Object.entries(given)) if (value && value.length) c[key] = value;
    if (!level.chars.includes(item.char)) level.chars += item.char;
  }
}

// pinyin for characters that have none; returns what to check, since some have more than one reading
function fillPinyin(data, cnchar) {
  const filled = [];
  for (const ch of new Set(data.levels.map(l => l.chars).join(''))) {
    const c = data.chars[ch] || (data.chars[ch] = {});
    if (c.py) continue;
    c.py = cnchar.spell(ch, 'array', 'tone', 'low')[0];
    const all = cnchar.spell(ch, 'poly', 'tone', 'low');
    filled.push(`${ch} ${c.py}${all.includes('|') ? ` (also read ${all.replace(/[()]/g, '').split('|').filter(p => p !== c.py).join(', ')})` : ''}`);
  }
  return filled;
}

// the story groups as a classic script, so the pages also work when opened as files
function writeGroups() {
  const file = path.join(root, 'data', 'groups.json');
  if (!fs.existsSync(file)) return;
  fs.writeFileSync(path.join(root, 'data', 'groups.js'),
    '// Generated by tools/build_sheets.js from data/groups.json. Edit the JSON, not this file.\n'
    + 'globalThis.HZ_GROUPS = ' + JSON.stringify(JSON.parse(fs.readFileSync(file, 'utf8')).groups) + ';\n');
}

// the list other apps read: one entry a sheet, links relative to the file
function writeCatalog(data) {
  const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
  // both scripts: simplified (the default, codes as before) and traditional (codes end in -T)
  const sheets = ['simplified', 'traditional'].flatMap(script => data.levels.flatMap(level => Draw.sheetsOf(data, level.id, script).map((s, i) => ({
    code: s.code, level: level.id, levelName: level.name, sheet: i + 1, script,
    chars: s.chars.join(''), pinyin: s.chars.map(ch => data.chars[ch].py),
    url: `sheet.html?code=${s.code}`, print: `sheet.html?code=${s.code}&view=print`,
    ...(script === 'traditional' ? {} : { pdf: `print/${s.code}.pdf` }),   // traditional sheets print from the page
  }))));
  fs.writeFileSync(path.join(root, 'worksheets.json'),
    '{\n "about": "Chinese 会写字 stroke-order worksheets, two-sided Letter. Links are relative to this file. Generated by tools/build_sheets.js.",\n "sheets": [\n'
    + sheets.map(s => '  ' + JSON.stringify(s)).join(',\n') + '\n ]\n}\n');
  return sheets.length;
}

// a stroke name from its shape (the game's guess, in simplified characters); used where cnchar has no name
function shapeName(medUp) {
  const med = medUp.map(([x, y]) => [x, -y]);
  const n = med.length;
  if (n < 2) return '点';
  const seg = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.hypot(dx, dy) < 2) return null;
    if (Math.abs(dy) <= 0.45 * Math.abs(dx)) return '横';
    if (Math.abs(dx) <= 0.45 * Math.abs(dy)) return dy > 0 ? '竖' : '提';
    if (dy > 0) return dx < 0 ? '撇' : '捺';
    return '提';
  };
  let len = 0;
  for (let i = 1; i < n; i++) len += Math.hypot(med[i][0] - med[i - 1][0], med[i][1] - med[i - 1][1]);
  if (len < 110) return '点';
  const m = Math.floor(n / 2);
  const a = seg(med[0], med[m]), b = seg(med[m], med[n - 1]);
  const overall = seg(med[0], med[n - 1]) || '点';
  const end = seg(med[Math.max(0, n - 3)], med[n - 1]);
  const right = (a === '横' && b === '竖') || (a === '竖' && b === '横');
  if (right) {
    if (end === '提' || end === '撇') return a === '横' ? (b === '竖' ? '横折钩' : '横钩') : '竖弯钩';
    return a === '横' ? '横折' : '竖折';
  }
  if (end === '提' && (overall === '竖' || overall === '横')) return overall + '钩';
  return overall;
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
  const take = flag => { const at = args.indexOf(flag); return at >= 0 ? args.splice(at, 2)[1] : null; };
  const sudoku = take('--sudoku'), add = take('--add'), at = take('--level'), name = take('--name');
  const level = /^\d+$/.test(at) ? Number(at) : at;   // 1 to 5, or G1 to G5
  if (add && !level) { console.log('--add needs --level <number>'); process.exit(1); }
  if (!args[0]) { console.log(fs.readFileSync(__filename, 'utf8').split('\nconst fs')[0]); process.exit(1); }
  const modules = path.resolve(args[0]);
  const lib = name => require(path.join(modules, name));
  const cnchar = lib('cnchar');
  cnchar.use(lib('cnchar-order'), lib('cnchar-radical'));

  const data = JSON.parse(fs.readFileSync(LEVELS_FILE, 'utf8'));
  if (sudoku) importSudoku(data, sudoku);
  if (add) addChars(data, add, level, name);
  const toCheck = fillPinyin(data, cnchar);
  if (sudoku || add || toCheck.length) writeLevels(data);

  // sayings: data/sayings.json has one per sheet (by code) and a bank of extra ones
  const sayingsFile = path.join(root, 'data', 'sayings.json');
  const sayings = fs.existsSync(sayingsFile) ? JSON.parse(fs.readFileSync(sayingsFile, 'utf8')) : { sheets: {}, bank: [] };
  const out = { levels: data.levels, chars: {}, sayings };
  const problems = [];
  for (const ch of new Set(data.levels.map(l => l.chars).join(''))) {
    const file = path.join(modules, 'hanzi-writer-data', ch + '.json');
    const c = data.chars[ch];
    if (!fs.existsSync(file)) { problems.push(`${ch}: no stroke data`); continue; }
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const info = cnchar.radical(ch)[0];
    const rad = c.rad || info.radical;
    const raw = cnchar.stroke(ch, 'order', 'name')[0];
    if (raw.length !== d.strokes.length) { problems.push(`${ch}: ${raw.length} stroke names but ${d.strokes.length} strokes`); continue; }
    out.chars[ch] = {
      py: c.py, words: c.words || [], like: c.like || '', tip: c.tip || '', say: c.say || '',
      rad, struct: (c.struct || info.struct).replace('结构', ''),
      names: raw.map((n, i) => strokeName(ch, n, d.medians[i], rad, i + 1, raw)),
      strokes: d.strokes, medians: d.medians,
    };
  }
  // traditional forms (data/script.json, from tools/build_script.py): the same characters drawn in traditional.
  // Stroke names come from the simplified character when it has the same number of strokes, else by shape.
  const script = JSON.parse(fs.readFileSync(path.join(root, 'data', 'script.json'), 'utf8'));
  out.trad = {};
  for (const ch of Object.keys(out.chars)) {
    const c = out.chars[ch], tc = script.trad[ch];
    const file = path.join(modules, 'hanzi-writer-data', tc + '.json');
    if (!fs.existsSync(file)) { problems.push(`${tc} (traditional of ${ch}): no stroke data`); continue; }
    const d = JSON.parse(fs.readFileSync(file, 'utf8'));
    const same = d.strokes.length === c.strokes.length;
    out.trad[ch] = {
      ch: tc, py: c.py,
      words: c.words.map(w => script.words[w] || w), like: script.trad[c.like] || c.like, tip: script.text[c.tip] || c.tip, say: script.text[c.say] || c.say,
      rad: script.trad[c.rad] || c.rad, struct: c.struct,
      names: d.medians.map((m, i) => (same ? c.names[i] : shapeName(m))),
      strokes: d.strokes, medians: d.medians,
    };
  }
  fs.writeFileSync(path.join(root, 'data', 'sheets.js'),
    '// Generated by tools/build_sheets.js from data/levels.json. Edit the JSON, not this file.\n' +
    '// Stroke shapes: hanzi-writer-data (Arphic Public License, see assets/ARPHICPL.TXT).\n' +
    'globalThis.HZ_SHEETS = ' + JSON.stringify(out) + ';\n');
  console.log(`${out.levels.length} levels, ${Object.keys(out.chars).length} characters -> data/sheets.js`);
  if (toCheck.length) console.log('Pinyin filled in, please check: ' + toCheck.join(', '));
  if (problems.length) { console.log(problems.join('\n')); process.exit(1); }
  console.log(`${writeCatalog(out)} sheets -> worksheets.json`);
  writeGroups();
}

main();
