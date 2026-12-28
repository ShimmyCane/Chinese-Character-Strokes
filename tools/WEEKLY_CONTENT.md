# Writing content for the weekly review sheet

The sheet lays itself out. A writer only supplies words, as JSON. The script checks them.

## A root family: `data/families/<name>.json`
Copy the shape of `data/families/kou.json`.
- `part` the shared part (口, 女, 木 …), `py`, `en`, `zh` its meaning, `strokes` how many strokes it has.
- `tip` (optional) one short line shown under the title. Leave it out if not asked for.
- `does.title` a short heading in Chinese and English. `does.chars` 3 to 6 of `[character, English, word containing it]`. Put the best four first.
- `sounds` (optional, only for sound words such as 吗 呢): leave it out for other families.
- `find` 8 characters to circle: some with the part, some without, mixed.

## Sentences: `data/sentences.json`
A list of `{ "parts": ["天上", "有", "白云"], "end": "。", "blank": "云", "en": "There are white clouds in the sky." }`
- 3 to 5 parts (word tiles the child puts in order), at most 9 characters, only one natural order.
- `blank` one character that appears once; the child writes it.
- Natural, correct Chinese a six-year-old would say. At least 8 must use only level 1 to 3 characters.

## Which characters may be used
Only levels 1 to 5: see `data/levels.json`. The radical of each character is `rad` in `data/sheets.js`.

## Check
Run `node tools/build_weekly.js`, fix every line it prints, then
`node tools/build_weekly.js --preview <name>` and look at `out/preview-<name>.pdf`.
