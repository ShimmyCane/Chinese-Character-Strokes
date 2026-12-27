# Templates (tools)

- `build_template_c.py`: template C, nine cards per Letter page. Reads a JSON list of `{char, pinyin, words}`. Makes `print/personal/` sheets and the gallery sample.
- `make_template_b.py`: template B, five per page, with the full notes. A copy of `Chinese-Character-Sudoku/tools/make_practice_sheet.py`; keep the two in step. Needs a strokes file (`assets/strokes.json` from the Sudoku repo) and the LXGW WenKai npm package (`npm pack lxgw-wenkai-webfont`).
- `chars_sample_c.json`, `chars_sample_b.json`: the samples in the gallery (generic words only).
- `intermediate_sheets.json`: the two personal sheets (levels 3 to 5, 9 to 13 strokes), built from `data/levels.json`.

Template A is the existing sheet (`sheet.html`, `print/HZ*.pdf`), so it has no script here.
