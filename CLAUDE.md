# Chinese Character Strokes — Claude Code pointer

Purpose: a kids' iPad game for practising the characters on the weekly 中文 worksheet. The child sees the pinyin and writes the character with a finger or Apple Pencil, stroke by stroke. A wrong stroke is corrected at once; after a set number of misses the right answer is shown and its stroke order plays.

- Design: `schematic.md`
- Q&A history: `convo/` (in Chinese, traditional; never compact; start a new version instead)
- AI notes: `04 AI/chinese-character-strokes/brief.md` and `lessons.md`
- Shared conventions: root `CLAUDE.md` (Index repo, public, privacy rules) and `02 Refs/Skills/ipad_website.md`
- Track: A. Family play

How to run: serve the folder (`python3 -m http.server`) and open `index.html` (the homepage; the tracing game is `game.html`). It also works when opened as a file, because the data is in classic scripts.

Check (`check.html`, 中文小测): a first guess at listening, speaking, reading and writing, open speaking tasks, a whole-lesson recorder, and an ability map for the tutor (`js/check-map.js`; test with `node tools/test_check_map.js`). Twelve levels up to high school (`research/curriculum/ladder.md`), in rounds of ten that start at level 1 (`js/check-adapt.js`, `node tools/test_check_adapt.js`). Signed in, answers are saved to `zhbh_answers` in the family database (by emoji, never names; read them with the view `zhbh_levels`). Design: `research/chinese-check.md`. Questions: `js/check-items.js`. `tools/lesson/` turns a saved recording into a report on a computer. Recordings, transcripts and reports are about real people: never in this repo. Bump the `?v=` in `check.html` when its files change. Every spoken line is recorded in six takes on one voice (`python3 tools/build_voice.py`; run it after changing `js/check-items.js`, then `node tools/test_voice.js`); the device voice is the fallback. 🚩 (`js/check-flag.js`) saves notes to `zhbh_flags`; compare takes with the view `zhbh_voices`. The character count and the plan are `js/check-plan.js` (levels and targets: `research/curriculum/ladder.md`; rank list `data/char-ranks.js` from `tools/build_char_ranks.py`).

Review (`review.html`): two children, `a` and `b` (never names). Each has a level in `data/record.js`; sheets use only characters up to it.
- Weekly sheets are template E: front = one root family, back = fill in, word order, own sentence. The page builds this week and the next three from the latest record; nothing is baked.
- Content is JSON a small model can write: `data/families/*.json` and `data/sentences.json`. Follow `tools/WEEKLY_CONTENT.md`, then `node tools/build_weekly.js` and `--preview <family>`. Read the Chinese yourself before committing.
- Ticks: one for each character once written alone, reviews 3, 7, 14, 30 and 60 days later (the Learning Kangaroo spacing); forgot starts again at 3 days. Sentence skills are marked alone / help / not yet.
- Finished sheets: `node tools/record.js sheet HZ2-01 --child a --chars 人儿子`. Read the characters off the paper, not the current sheet code. Results: the page writes the `review` and `skill` lines. Then `node tools/test_review.js`.
- The home page prints this week for either child in one tap. Both pages use `js/kids.js`; names typed there stay in the browser (localStorage), never in a file.
- Coaching a parent: `research/coaching.md`.

Weekly upload (the one file to edit):
- Add a batch to `data/batches.json`: `{ "date": "YYYY-MM-DD", "lesson": "第二課", "items": [{ "ch": "字", "py": "pinyin" }] }`. Each upload date becomes its own tab, newest first.
- Run `python3 tools/build_batches.py path/to/hanzi-writer-data/package` (writes `data/batches.js` and `data/strokes.js`; see its docstring to get the package).
- Run `node tools/test_data.js` (checks one character per item, pinyin, no repeats in a batch, and stroke data for every character).
- If a new character is added, run `python3 tools/build_font.py path/to/lxgw-wenkai-webfont/files` so the big character uses the Kai font (`tools/build_font.py` needs `pip install fonttools brotli`).

Worksheets: one template, **Ying's**, drawn by `js/sheet-draw.js` for every sheet (levels, graded, chapters, groups, typed and picked sets). Five characters a side, two sides. Pinyin above the character; stroke order above eight boxes; the first box shows the character at 25%, the second at 10%, the rest are blank. Words and sentence below, a rule top and bottom, the sheet's ID top right and its blurb (`data/sayings.json`) at the foot. Black, white and grey only. Levels 1 to 5 are the Sudoku game's (60, 60, 60, 60, 70).
- New characters: `node tools/build_sheets.js <node_modules> --add 婆医耳 --level 5` (or a JSON list; see its header), check the pinyin it prints, then `python3 tools/build_font.py ...` and `node tools/test_sheets.js`. Hand edits go in `data/levels.json`.
- After any change to characters or pages, run `node tools/make_worksheets.js --publish` (needs Playwright) and commit what it writes: `print/*.pdf`, the library `print/index.html` (the page to print from: stored sheets on one tab, the generator on the other) and `README.md`. Also run `node tools/publish_groups.js`. After editing `data/groups.json`, run `node tools/build_sheets.js` to refresh `data/groups.js`.
- `node tools/make_worksheets.js` without it writes one-off pages to `out/` (not committed). `--level`, `--sheet`, `--chars`, `--pdf`.
- Templates: `print/templates/index.html` shows Ying's template, the three under review: D (word flower), E (root family, `review.html`) and K (match up), and the archived A, B and C. Each is a picture (`print/templates/thumbs/`, first page of the sample PDF, made with `pdftoppm`) that opens the PDF. A, B and C are in `archive/`; do not build from them. New template ideas are talked over from a sketch (Quick Detail, linked on the home page).
- Navigation: `js/site.js` holds the one list of pages. It builds the homepage (`index.html`) and the ⚙️ on every page, so add a new page there and give it `<script src="…js/site.js">`. `node tools/test_site.js` checks it.
- Chapter worksheets (`print/chapters/`): ten two-sided sheets a chapter, listed in `data/chapter_chars.json`; `node tools/make_chapter_sheets.js` writes the PDFs and the page.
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
- A child's writing stays on paper: never commit, store or keep a photo, scan or copy of it. The one record allowed is `data/record.js` (level, which characters, when, remembered or forgot, sentence skills, compliments, practice points), for children `a` and `b`, with no names.
- Bump `VERSION` and add a `CHANGELOG` line in `js/site.js` for each user-visible change.
