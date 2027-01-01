# Credits and licences for bundled files

- **Hanzi Writer** (`js/vendor/hanzi-writer.min.js`, v3.7.3): MIT licence, © 2014 David Chanin. Licence text: `js/vendor/LICENSE-hanzi-writer.txt`. https://hanziwriter.org
- **Stroke data** (`data/strokes.js`): from `hanzi-writer-data` 2.0.1, which comes from Make Me a Hanzi, derived from Arphic Technology's fonts. Arphic Public License: `assets/ARPHICPL.TXT`. Only the characters in `data/batches.json` are included. Rebuild with `tools/build_batches.py`.
- **Check page stroke data** (`data/check-strokes.js`): the characters asked on `check.html`, from the same `hanzi-writer-data` 2.0.1, Arphic Public License.
- **Lesson tools** (`tools/lesson/`, run on a computer, nothing bundled): sherpa-onnx (Apache-2.0) with the pyannote segmentation, 3D-Speaker and SenseVoice models from its releases (each under its own licence), praat-parselmouth (GPL-3.0), jieba (MIT), numpy (BSD).
- **Font** (`assets/fonts/wenkai-subset.woff2`): a subset of LXGW WenKai (霞鹜文楷) 1.7.0 from the `lxgw-wenkai-webfont` package, SIL Open Font License 1.1: `assets/fonts/OFL.txt`. The subset keeps only the characters this page shows. Rebuild with `tools/build_font.py`.
- **Stroke-name helper** (`js/app.js`, `strokeName`): adapted from 汉字数独 `js/engine.js` (same project family, shape-based guess).
- **Worksheet data** (`data/sheets.js`): stroke shapes from `hanzi-writer-data` 2.0.1 (Arphic Public License, as above); stroke names, 部首 and 结构 from `cnchar`, `cnchar-order`, `cnchar-radical` 3.2.6 (MIT, https://github.com/theajack/cnchar). Pinyin and words for levels 1 and 2, and the level 5 entries (pinyin, words, tips, sentences), come from the Chinese Character Sudoku repo.
- **Latin font** (`assets/fonts/playpen-sans-*.woff2`): Playpen Sans from `@fontsource/playpen-sans`, SIL Open Font License 1.1: `assets/fonts/OFL-PlaypenSans.txt`.
- **Worksheet look** (Kip in `js/sheet-draw.js`, `js/ink.js`, `css/sheet.css`): copied from the Learning Kangaroo repo.

How the files were fetched: `npm pack hanzi-writer-data` and `npm pack lxgw-wenkai-webfont`, then the build tools in `tools/`.

- Character frequency order (`data/char-ranks.js`): counted from [wordfreq](https://github.com/rspeer/wordfreq), data CC BY-SA 4.0.

Recorded lines (`audio/v/`, `research/voice/audio/`): made with [MeloTTS](https://github.com/myshell-ai/MeloTTS) Chinese (MIT), run with sherpa-onnx.
