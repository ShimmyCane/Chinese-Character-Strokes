# Lessons learned

Notes from building the print library, the generator and the level 5 sheets. Newest first within each part.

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

## Review and tickets

- Agent reviews found real bugs. Each finding still needed a check in the browser: one ticket was wrong (the field is `say`, not `sentence`), and the level counts were wider than first reported.
- Check the field names in the data before writing a ticket about it.

## Git and publishing

- Commit and push only when asked, or when the stop hook says so. Merge only when the user asks; the user asked each time.
- A merged PR does not reopen. Start a new draft PR for new work on the same branch.
- The live site can keep the old page for a few minutes after a merge. Reload, or check the file on the site.
