# Lesson tools

For a grown-up on a computer. They open no network connection. Keep recordings, transcripts and reports outside every repo.

| File | Does | Needs |
|---|---|---|
| `lesson.py` | one whole lesson: who spoke, what was said, a report | ffmpeg, the packages and models below. From a transcript: Python only |
| `profile.py` | a learner’s word map, star table and lesson log, drawn by subject and date from dated reports | Python only |
| `listen.py` | timing and a pitch drawing of a short take | ffmpeg, praat-parselmouth |
| `test_lesson.py` | checks the report's counts on an invented transcript | Python only |
| `sample_profile.json` | invented example of the profile format | |
| `sample_transcript.txt` | the invented transcript, and an example of the format | |

## Set up once

```
python3 -m venv ~/lesson-tools
~/lesson-tools/bin/pip install sherpa-onnx numpy praat-parselmouth jieba
mkdir -p ~/lesson-models && cd ~/lesson-models
base=https://github.com/k2-fsa/sherpa-onnx/releases/download
curl -LO $base/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2
curl -LO $base/speaker-recongition-models/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx
curl -LO $base/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2
for f in *.tar.bz2; do tar xjf "$f"; done
```

About 210 MB to download. A 34-minute file took six and a half minutes on a four-core computer. `recongition` is how the project spells it. The files come from the sherpa-onnx project's own releases. SHA-256 on 2026-12-31:

| Model | Part it plays | Licence | SHA-256 |
|---|---|---|---|
| pyannote segmentation 3.0 | when someone speaks | MIT | `24615ee884c897d9d2ba09bb4d30da6bb1b15e685065962db5b02e76e4996488` (archive) |
| 3D-Speaker ERes2Net | which voices are the same | Apache-2.0 (its project's) | `f1ee61be04000b50392a63442e5dd9feaea7e81dddd494d3647cf1c3d88a1498` |
| SenseVoice small, int8 | Chinese and English words | FunASR Model License 1.1 | `7d1efa2138a65b0b488df37f8b89e3d91a60676e416f515b952358d83dfd347e` (archive) |

## Run

```
py=~/lesson-tools/bin/python
$py -I lesson.py ~/Downloads/lesson.webm --out ~/lessons/one --models ~/lesson-models --speakers 3
```

1. Play `voices/S1.wav`, `S2.wav`… to hear who is who.
2. Open `transcript.txt`. Fix the words that matter. `# check the next line` marks a line whose pitch fits another voice.
3. Run again on the transcript, naming the child (two children: `--child S2,S4`):
   `$py -I lesson.py ~/lessons/one/transcript.txt --out ~/lessons/one --child S2`

A person can also type the transcript from scratch; no models are needed then.

## How far to trust it

- **Always give `--speakers`.** Without it, one test voice was split in two.
- **The child is a guess from pitch** and never better than "fair". A woman talking to children can sound as high as an older child. Without a clear case the report has no child section and asks.
- **Words are a draft.** It has not been tried on a real child's voice. In the test, *honey* inside a Chinese sentence came out as 海尼, so English is undercounted.
- **Voices get swapped** most on short replies, overlaps and changes of language.
- **Question types, recasts and topic are simple rules**, marked `[guess]`.
- **Tones are not judged.** The transcript cannot show them.
