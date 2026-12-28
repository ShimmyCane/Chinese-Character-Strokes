# Chinese Character Strokes — Claude Code pointer

Purpose: a kids' iPad game for practising the characters on the weekly 中文 worksheet. The child sees the pinyin and writes the character with a finger or Apple Pencil, stroke by stroke. A wrong stroke is corrected at once; after a set number of misses the right answer is shown and its stroke order plays.

- Design: `schematic.md`
- Q&A history: `convo/` (in Chinese, traditional; never compact; start a new version instead)
- AI notes: `04 AI/chinese-character-strokes/brief.md` and `lessons.md`
- Shared conventions: root `CLAUDE.md` (Index repo, public, privacy rules) and `02 Refs/Skills/ipad_website.md`
- Track: A. Family play

How to run: serve the folder (`python3 -m http.server`) and open `index.html` (the homepage; the tracing game is `game.html`). It also works when opened as a file, because the data is in classic scripts.

Review (`review.html`): one tick for each character once it has been written alone, then reviews 3, 7, 14, 30 and 60 days later (the Learning Kangaroo spacing); forgot starts again at 3 days.
- When a finished sheet comes in: `node tools/record.js sheet HZ2-01 --chars 人儿子` (add `--traced` if it was traced). Read the characters off the paper, not the current sheet code: older printouts can hold different characters.
- Review results: `node tools/record.js review --ok 大小 --forgot 爱` (the page writes this line). Then `node tools/test_review.js`.
- Weekly review sheets (like the Learning Kangaroo maths review): edit `data/review_weeks.json`, then `node tools/make_review_sheets.js` writes `print/review/`. Only characters already written can be asked.
- Coaching a parent: `research/coaching.md`.

Weekly upload (the one file to edit):
- Add a batch to `data/batches.json`: `{ "date": "YYYY-MM-DD", "lesson": "第二課", "items": [{ "ch": "字", "py": "pinyin" }] }`. Each upload date becomes its own tab, newest first.
- Run `python3 tools/build_batches.py path/to/hanzi-writer-data/package` (writes `data/batches.js` and `data/strokes.js`; see its docstring to get the package).
- Run `node tools/test_data.js` (checks one character per item, pinyin, no repeats in a batch, and stroke data for every character).
- If a new character is added, run `python3 tools/build_font.py path/to/lxgw-wenkai-webfont/files` so the big character uses the Kai font (`tools/build_font.py` needs `pip install fonttools brotli`).

Worksheets (`sheet.html`): animated 笔顺 and two-sided printable pages with a Learning Kangaroo header. Keep the pages minimal: a straight ruled grid, eight big boxes across, each box adds one stroke, then empty boxes for the child's own writing (16 boxes past 5 strokes). No school-workbook columns, tracing outlines or hand-drawn grid lines. Levels 1 to 5 are the Sudoku game's (60, 60, 60, 60, 70).
- New characters: `node tools/build_sheets.js <node_modules> --add 婆医耳 --level 5` (or a JSON list; see its header), check the pinyin it prints, then `python3 tools/build_font.py ...` and `node tools/test_sheets.js`. Hand edits go in `data/levels.json`.
- After any change to characters or pages, run `node tools/make_worksheets.js --publish` (needs Playwright) and commit what it writes: `print/*.pdf`, the library `print/index.html` (the page to print from: stored sheets on one tab, the generator on the other) and `README.md`. Also run `node tools/publish_groups.js`. After editing `data/groups.json`, run `node tools/build_sheets.js` to refresh `data/groups.js`.
- `node tools/make_worksheets.js` without it writes one-off pages to `out/` (not committed). `--level`, `--sheet`, `--chars`, `--pdf`.
- Templates (see `print/templates/index.html`, linked from ⚙️): A is the 会写字 sheet above (no tracing guide). B (`tools/templates/make_template_b.py`) is five per page with full notes. C (`tools/templates/build_template_c.py`) is nine cards per page with a faint tracing character; it is the rule exception, so the no-tracing rule above applies to A only. Personal sheets in template C go in `print/personal/`.
- Navigation: `js/site.js` holds the one list of pages. It builds the homepage (`index.html`) and the ⚙️ on every page, so add a new page there and give it `<script src="…js/site.js">`. `node tools/test_site.js` checks it.
- Chapter worksheets (`print/chapters/`): ten two-sided template A sheets a chapter, listed in `data/chapter_chars.json`; `node tools/make_chapter_sheets.js` writes the PDFs and the page.
- Every page that lists worksheets has a print button per sheet, per chapter or level, and print all.
- Capability card: `capabilities/chinese-worksheets.json` (MCP-style tool list) and `capabilities/README.md`. Keep them in step with the tools. The tutor's copy is mirrored in the Index repo under `03 Projects/My Curiosities/capabilities/Chinese/`.
- Other apps (My Curiosities) read `worksheets.json`: each sheet's code, characters, pinyin and links (`sheet.html?code=HZ1-01`, add `&view=print` for just the two pages).
- Stroke rules, sources and the name fixes: `research/stroke-order.md`.
- These pages are simplified, like the school sheet and the Sudoku levels (an exception to the traditional rule below).

Project rules:
- Characters come from the worksheet photos only (traditional). Readings are checked by Jimmy before they go in.
- Interface languages: simplified Chinese (the default), traditional Chinese and English, picked in ⚙️. Write page text once in the page, add it to `data/i18n.json`, then run `python3 tools/build_i18n.py`. Practised characters and printed sheets are never translated.
- The answer is shown after the set number of misses (default 2). Never leave a child stuck without the right answer.
- Hints match 汉字数独 3.0 (💡 next stroke, 🙋 stroke name, ▶ 筆順 whole animation).
- No names, scores or school details in any file (public repo). The worksheet photo is not committed.
- A child's writing stays on paper: never commit, store or keep a photo, scan or copy of it. The one record allowed is `data/record.js` (which characters, when, remembered or forgot, compliments, and up to three practice points), with no name.
- Bump `VERSION` and add a `CHANGELOG` line in `js/site.js` for each user-visible change.
