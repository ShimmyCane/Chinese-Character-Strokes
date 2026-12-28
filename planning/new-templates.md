# New templates: ideas to look at

2026-12-28: **Ying's template** is now the main template (`js/sheet-draw.js`). A, B and C are archived in `archive/`. D, E and K stay for review.

Status: three are kept. **E** (root family) is the weekly review sheet (`review.html`). **D** (word flower, one main character per sheet) and **F** (match up, first tried as K) have prototypes (`print/templates/ideas/`, built by `tools/templates/make_ideas.js` from `data/template_samples.json`). All other ideas are dropped. The list below is the first round of ideas.

## Built as samples

- **D 词梯 (word ladder).** One traced character, then its two words as rows of blank boxes to write them. Good for words, not only strokes. Sample: `print/templates/ideas/template-d-word-ladder.pdf`.
- **E 部首家族 (radical family).** One big radical, then the characters that share it, each in a small box to trace. Good for seeing how a radical works across characters. Sample: `print/templates/ideas/template-e-radical-family.pdf`.
- **F 句子条 (sentence strip).** A sentence from `data/levels.json` (`say`), one box per character. Good for reading and writing together. Sample: `print/templates/ideas/template-f-sentence-strip.pdf`.

## More ideas (not made yet)

- **G 笔顺格 (stroke count).** Each row asks "how many strokes?" first, then the child writes the character and checks the count. Uses the stroke data the repo already has.
- **H 找一找 (find it).** A grid of the characters from a level, with one character to circle wherever it appears, like a word search. Good for recognising a character, before writing it.
- **I 拼一拼 (put together).** A radical and a part on separate cards, to join into a character. Uses `structure` and `radical` from the data.
- **J 日记条 (diary line).** One line per day with a prompt word from the sheet. Keeps the characters in use.
- **K 对对碰 (match the pair).** Pinyin on one side, character on the other; the child draws a line. Good for checking readings.

## Questions to answer before building any of them

1. Which of D to K should become a real template, and in what order?
2. Should a new template go into the gallery at `print/templates/index.html` straight away, or wait for a sample you approve?
3. Do you want a template for a whole chapter (like the template A worksheets), or for a single page?
