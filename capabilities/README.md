# Capability card: Chinese worksheets

Source of truth: `capabilities/chinese-worksheets.json` in `ShimmyCane/Chinese-Character-Strokes`. The copy the tutor reads is in `03 Projects/My Curiosities/capabilities/Chinese/` in the Index repo, mirrored from this file. Update both when this changes.

## What the repo can make
- **One template:** Ying's (five characters a side). Under review: D (word flower), E (root family), K (match up). A, B and C are archived. Samples: `print/templates/index.html`.
- **Level sheets:** levels 1 to 5 and G1 to G5 (the game's characters), in `print/`.
- **Personal sheets:** any set of characters that have stroke data: `print.html?chars=…` or `practice.html`.

## What to ask for (the tutor can request these)
1. A personal sheet: name the characters (each must have stroke data) and the owner's approval.
2. A new character or group: edit `data/levels.json` or `data/groups.json`, then run the build and publish.
3. A template change: edit `js/sheet-draw.js`, then rebuild the PDFs and the sample.

## What it cannot do
- No database, no network writes. Progress and notes stay on the device.
- No names, scores or school details in any file (public repo).
- Readings are checked by the owner before they go in.

## Tools (details in the JSON)
- `make_worksheets` (node): level, sheet or chosen characters; `--publish` writes print/.
- `build_sheets` (node): add characters to `data/levels.json`.
- `test_sheets` (node): data checks.

## Before filing a ticket
Say what is wanted in one line, name the template, and list the characters (or the level). Do not name a family member, a school, a place or any private text: tickets are public.
