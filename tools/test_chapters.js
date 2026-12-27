// The rules every chapter worksheet must keep (lessons-learned.md): node tools/test_chapters.js
// tools/make_chapter_sheets.js runs the data rules first and stops on a failure.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
require(path.join(root, 'data', 'sheets.js'));   // what gets drawn: words come from here, not data/levels.json
const Draw = require(path.join(root, 'js', 'sheet-draw.js'));
const data = globalThis.HZ_SHEETS;
const SHEETS = 10, SIDE = 4;

function checkData() {
  const fails = [];
  const { chapters } = JSON.parse(fs.readFileSync(path.join(root, 'data', 'chapter_chars.json'), 'utf8'));
  for (const [name, chapter] of Object.entries(chapters)) {
    const sheets = chapter.sheets || [], seen = new Set();
    if (sheets.length !== SHEETS) fails.push(`${name}: ${sheets.length} sheets, not ${SHEETS}`);
    sheets.forEach((pair, i) => {
      const at = `${name} sheet ${i + 1}`;
      if (pair.length !== 2 || pair.some(side => [...side].length !== SIDE)) return fails.push(`${at}: needs a front and a back of ${SIDE} characters`);
      const all = [...pair.join('')];
      if (new Set(all).size !== all.length) fails.push(`${at}: a character is on it twice`);
      const same = [...all].sort().join('');
      if (seen.has(same)) fails.push(`${at}: the same characters as an earlier sheet`);
      seen.add(same);
      for (const c of all) {
        if (!chapter.chars.includes(c)) fails.push(`${at}: ${c} is not in this chapter`);
        else if (!data.chars[c]) fails.push(`${at}: ${c} has no stroke data`);
        else if (data.chars[c].words.length < 2 || !data.chars[c].words.slice(0, 2).every(w => w.includes(data.chars[c].ch || c))) fails.push(`${at}: ${c} needs two words that use it`);
      }
      for (const side of pair) if (Draw.paginate(data, [...side]).length !== 1) fails.push(`${at}: ${side} does not fit one side`);
    });
  }
  return fails;
}

// every printed file exists and prints on both sides, and the page has all the print buttons
function checkFiles() {
  const fails = [], dir = path.join(root, 'print', 'chapters');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const { chapters } = JSON.parse(fs.readFileSync(path.join(root, 'data', 'chapter_chars.json'), 'utf8'));
  const want = [['all.pdf', Object.keys(chapters).length * SHEETS * 2]];
  for (const name of Object.keys(chapters)) {
    want.push([`${name}/chapter.pdf`, SHEETS * 2]);
    for (let k = 1; k <= SHEETS; k++) want.push([`${name}/worksheet-${String(k).padStart(2, '0')}.pdf`, 2]);
  }
  for (const [file, pages] of want) {
    if (!html.includes(`href="${file}"`)) fails.push(`no print button for ${file}`);
    const at = path.join(dir, file);
    const got = fs.existsSync(at) ? (fs.readFileSync(at, 'latin1').match(/\/Type\s*\/Page\b/g) || []).length : 0;
    if (got !== pages) fails.push(`${file}: ${got} pages, not ${pages}`);
  }
  return fails;
}

module.exports = { checkData, SHEETS };
if (require.main === module) {
  const fails = [...checkData(), ...checkFiles()];
  fails.forEach(f => console.log('FAIL', f));
  if (!fails.length) console.log('OK: chapter worksheet checks passed');
  process.exit(fails.length ? 1 : 0);
}
