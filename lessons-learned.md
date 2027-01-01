# Lessons learned

Notes from building the print library, the generator and the level 5 sheets. Newest first within each part.

## 中文小测 map (2027-01-01)

- **Who is it for goes in the header.** A child picker in the middle of the page was missed. A two-child page needs an A / B toggle upper right, using the same saved choice (`zhbh.child`) as the other pages.
- **Read this file before building a screen.** The floating ⚙️ covering buttons was already noted here, and the new map repeated it.

## One template for every sheet (2026-12-28)

- **A sketch is a good spec.** A hand drawing with one colour per part settled the layout in one round. The colours were labels for the parts, not the print colours: ask, or default to black and white for print.
- **One drawing file made the switch cheap.** Levels, chapters, groups and typed sheets all call `js/sheet-draw.js`, so changing it changed them all. The second layout (school practice) had its own code and pages, and most of the work was unhooking it.
- **Sheet counts and codes change with the layout.** Five characters a side gave 134 sheets in the levels, down from 155. Check `data/sayings.json` (one blurb per code) and anything that reads `worksheets.json`.
- **Generate, then look.** Builders regenerate every PDF the same way; agents are useful for looking at the pages, not for redrawing them.
- **Archive, do not delete.** Old templates moved to `archive/` with a sample each.

## Working with photos of the books (level 5)

- A photo of a page holds 7 characters here (3 + 3 + 1 across). Read each page right to left, top to bottom, the way the book reads.
- Hands cover cells, and small photos blur some characters. Check every page's count against the level list before saving. The check caught a missed character (友) on the first pass.
- A page order from photos is not a book order. The level's group blocks (第1组 …) were just slices of the level list, not books. Do not name groups after books until the books themselves are known.
- Photos show characters, not 组词 words. Words still come from the phrase list unless the user picks them.
- Before the photo check, count everything: 70 in the level, 63 in the photos, 7 not photographed. Say so, do not guess where the 7 belong.

## Sheets and pages

- Sheets were packed by height, so a sheet held about eight characters and crossed photo pages. Anything the user checks against a book must have explicit sheet groups (`sheets` in `data/levels.json`).
- Stored PDFs go stale the moment the drawing code changes. After any change to characters or pages run `node tools/make_worksheets.js --publish` and `node tools/publish_groups.js`, then check the PDF text, not just the file size.
- Traditional sheets print from the page; they are not stored as PDFs. Their links in `worksheets.json` must not point at PDFs that do not exist (a test now checks this).
- Each sheet needs its own saying. A new sheet without one fails `test_sheets.js`.
- The Kai font subset must contain every character on every page, including traditional forms. `build_font.py` scans the page files; add any new page file to its list.

## Game and pages (what broke on the live site)

- One mismatched quote in the change log stopped the whole game from loading. `test_data.js` now parses every script, so one bad file cannot hide.
- A reveal of the answer ran once only. It must run again after every run of misses (the child must never be left stuck).
- A running stroke animation carried on after the child moved to the next character. Each run now has an id; a new character ends the old run.
- The floating settings button covered answer buttons on some screens. It now sits in the header. Check layouts at phone, iPad portrait and iPad landscape sizes.
- A browser's own Print gave a blank page, because the sheets were drawn only when the button was pressed. Fill the print area before the browser prints.

## Chapter worksheets and review (2026-12-27)

- **Check the words in the sheet data, not only in levels.json.** `make_worksheets.js` reads `data/sheets.js`, which is built from `levels.json`. A word added to `levels.json` did not show on the page until the generated copy was fixed too. A page-by-page check of the PDF text caught it (哥哥 missing on four pages).
- **Repeats need a rule.** A pool whose size divides by four repeats sheets exactly after a few sheets (32 characters gave the same sheet twice in ten). Rotate the pool each time it wraps, and check that no two sheets in a chapter are the same.
- **A bad script name looks like a good run.** A loop that numbered files by line position wrote some sheets under the wrong number and reported success. Give every job its chapter and number explicitly, then check the file count per chapter.
- **Use the repo's own generator for each page.** It prints two sides; keep only the front page, and check the page count (one page) rather than trusting the file size.
- **Check the simplified and traditional forms first.** A pool typed by hand had traditional characters, and the repo's data is simplified, so several characters had no entry. Take the list from the source text, not from memory.
- **Count what is missing before saying done.** A single missing word is easy to miss; a check across every file (characters and both words per page) found the four cases in one pass.
- **Contact sheets make page review quick.** Ten thumbnails per chapter showed the layout of all sixty pages in six images. Spot details (the word line, the empty boxes) still need a full-size look.
- **Tickets: write the done-when as checks, and do the sample first.** The sample step caught a wrong stroke-data assumption (the data is in `sheets.js`, not `levels.json`) before ten more sheets were made.
- **Keep the private source out of public files.** The chapter pools hold characters only, with neutral names (reference-1 and so on); the book's name and text stay in the private database.

## Review and tickets

- Agent reviews found real bugs. Each finding still needed a check in the browser: one ticket was wrong (the field is `say`, not `sentence`), and the level counts were wider than first reported.
- Check the field names in the data before writing a ticket about it.

## Git and publishing

- Commit and push only when asked, or when the stop hook says so. Merge only when the user asks; the user asked each time.
- A merged PR does not reopen. Start a new draft PR for new work on the same branch.
- The live site can keep the old page for a few minutes after a merge. Reload, or check the file on the site.

## Rules for new worksheets (2026-12-27)

Checked by `node tools/test_chapters.js`; `tools/make_chapter_sheets.js` stops if the data rules fail.

- A worksheet is two-sided: a front and a back. A front-only sheet is not finished.
- Ten sheets a chapter, four characters a side, no character twice on a sheet, no two sheets alike.
- Every character has two words that use it. The words printed come from `data/sheets.js`, not `data/levels.json`.
- Each sheet has its own code (`CH1-01`), so headers and footer sayings differ.
- The page says how many sheets each chapter has, and has print per sheet, per chapter and print all.
- Look at every page before merging; a check can't see a bad layout.
