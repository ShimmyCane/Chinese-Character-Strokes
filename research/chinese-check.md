# 中文小测 · Chinese Check

The page `check.html`. It started as a nursery project in the Index repo and moved here in 0.19.0. Q&A before the move: `convo/check v0.1.md`.

Track: A (family play), with a grown-up beside the child.

Purpose: a short first guess at where a child is in spoken and written Chinese, so they can start the curriculum (`Index repo: 03 Projects/My Curiosities/planning/chinese_curriculum.md`) in the right place.

Status: adaptive test 0.22.0 (2027-01-01). Not yet checked on an iPad.

## How it works
| Part | Child does | Who marks |
|---|---|---|
| 👂 Listen | hears a word or sentence, taps a picture or animation | the page |
| 🗣️ Speak | answers a spoken question about a picture; may record and play back | a grown-up (会, 差一点, 还不会) |
| 👀 Read | reads characters, taps a picture | the page |
| ✏️ Write | traces (stages 1 and 2) or writes (3 to 5) in stroke order | the page: 2 mistakes or fewer passes, 5 or fewer is half |

Ten levels per part, anchored to school grades (`curriculum/ladder.md`), at least five items a level. The test adapts (`js/check-adapt.js`, a one-parameter item response model): each answer moves the estimate and the next question comes from the nearest level; while every answer is right or wrong it leaps two levels. It stops after 8 to 14 questions (10 at most for speaking and writing) and gives a level with a likely range. Items asked longest ago come first, so a new round brings new questions. 🎯 runs all four parts. Check: `node tools/test_check_adapt.js`.

## Character count and plan (0.23.0)
`js/check-plan.js`, following `curriculum/ladder.md`. The count logs each character as skill `chars` (level = band). The plan reads those and the level estimates. Rank list: `python3 tools/build_char_ranks.py`.

## Family database (0.22.0)
`js/check-sync.js`. When signed in (⚙️ → 家庭登入), answers go to `zhbh_answers` (view `zhbh_levels`) in the Family project: `supabase/002_zhbh_answers.sql`. Emoji, skill, level, score, question and time only. Removed entries are marked `removed`, not deleted. Signed out, results stay on the device and are sent at the next sign-in.

## Ability map (site 0.20.0)
For the tutor. `js/check-map.js`. Each circle is one skill at one stage (40 circles, the same questions as above).
- The toggle is upper right on the start, results and map screens (locked during a question): 🐮 = `a`, 🐶 = `b` (the two children, shared with `review.html`), 🐮🎀 = `m`, 🐯 = `t`. The emoji are the family members' own from the family database; names are never in the repo.
- Every answer and every tutor mark is logged with its date, for children `a` and `b`, in the browser (`chinese-check.map.v1`) and, signed in, in the family database. ↩︎ on a question takes its entry out again.
- Colour, from the last three entries: can do (three entries scoring 2.5 or more), growing (half or better), not yet, not seen. Faded after 21 days without a new entry.
- Ask next (ring): in each skill, the first circle above the estimated level that is not a fresh can do. ▶ asks its three questions only.
- Next lesson: warm up (can do), teach (not yet, growing), find out (not seen).
- Characters: from `data/record.js` (paper worksheets), not from the check.
- 💾 saves a backup file and 📂 merges one back. Never commit a backup.
- Limits: three questions is thin evidence and a four-picture question is guessed right one time in four. Maps sync between devices only when signed in.

## Talk (0.2)
Five open tasks (chat, say it again, picture story, retell, you teach) recorded as raw audio. The grown-up saves each take as a file. What to listen for: `Index repo: 03 Projects/My Curiosities/planning/chinese_speaking.md`.

`tools/lesson/listen.py` reads saved recordings on a computer and reports length, share of time speaking, pauses and pitch range, with a pitch drawing. It does not turn speech into words and does not judge tones.

## Lesson (0.3)
📼 records a whole lesson, 30 minutes or more, as one file on the device. Nothing is sent.
- Running time, recording state, sound level, size so far; warns if nothing is heard for 30 seconds or the microphone is taken.
- Echo cancelling, noise suppression and auto gain are requested off (H10). The screen is kept on where the browser allows.
- A piece goes to a backup in the browser every five seconds. After a crash or a closed tab, 📼 offers what was recorded. The backup is cleared only when the grown-up says the file is saved, or throws it away.
- Leaving while recording or unsaved asks first. Sound is compressed (about 128 kbit/s where the browser agrees, roughly 1 MB a minute).

`tools/lesson/lesson.py` turns the file into a transcript with speakers and a report about the child, the adults and the topic. Every line is marked measured, counted or guess. A person confirms who the child is. The analysis runs without models on a typed transcript. Setup and limits: `tools/lesson/README.md`. What to do with a report: `Index repo: 03 Projects/My Curiosities/planning/lesson_loop.md`.

## Files
`check.html`, `js/check-items.js` (all questions), `js/check.js`, `js/check-map.js`, `js/check-art.js` (animals and scenery, our own line work in code, picked by emoji), `tools/test_check_map.js`, `js/check-lesson.js` (the lesson recorder), `tools/lesson/`, `css/check.css`, `data/check-strokes.js`.

## Limits
- The lesson recorder has not run on a real iPad or for a full 30 minutes on any device. The report has not been tried on a real child's voice.
- The items were written by an AI and not validated. A Chinese teacher should review them.
- The page does not judge pronunciation or tones; the grown-up does.
- Simplified characters only.
- Sound uses the device's Mandarin voice; a grown-up can read instead. Animations are moving emoji, not video.

## Lessons to apply
- F7, do not spoil the answer: no pinyin or English on question screens; the writing button does not show the character.
- F2, undo: ↩︎ on every question.
- L1, content apart from the engine: `js/check-items.js`.
- L17, family details are never content: results on the device and in the signed-in family database only.
- P2, errors opt-in at the bottom behind ⚙️.
- H10, microphone clean-up off for the lesson.
- H9, sounds made with Web Audio.
- T3, a browser test with zero errors at three widths.
