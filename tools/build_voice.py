#!/usr/bin/env python3
"""Record part of what the checker says, in six takes on one voice. One command:

    python3 tools/build_voice.py [--work DIR] [--share 0.1]

- reads the lines from js/check-items.js (questions, speaking prompts, writing cues, talk tasks)
- picks a share of the questions, spread evenly over the levels (with their written choices);
  short phrases and every other line are read by the device's own voice
- records only what is missing, removes recordings nothing uses any more
- writes audio/v/<take>/<id>.mp3 and data/voice.js (line -> id)
- plays each new recording back to a speech recogniser and lists doubtful ones in research/voice/doubtful.json
- remakes the comparison clips for research/voice/index.html

The voice is MeloTTS Chinese (MIT). TAKES are the variations on it. Delivery: give a question `how: 'urgent'`
(or quick, slow, gentle) in check-items.js; DELIVERY changes the pace.
The models come from sherpa-onnx releases on GitHub and stay in --work, outside the repo.
Needs: pip install sherpa-onnx soundfile numpy pypinyin ; ffmpeg ; node.
"""
import argparse, hashlib, json, os, subprocess, sys, tarfile, urllib.request
from concurrent.futures import ProcessPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/'
MELO = 'vits-melo-tts-zh_en'
ASR = 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17'
# The take is what flags and answers record: do not change what a letter means, add a new one.
# pace: speaking speed. noise: how much the tune varies. rhythm: how much the sound lengths vary. pitch: 1 = as is.
TAKES = {
    '6a': dict(pace=0.9, noise=0.667, rhythm=0.8, pitch=1.0),   # as first heard
    '6b': dict(pace=0.8, noise=0.667, rhythm=0.8, pitch=1.0),   # slower
    '6c': dict(pace=1.0, noise=0.667, rhythm=0.8, pitch=1.0),   # natural pace
    '6d': dict(pace=0.9, noise=0.9, rhythm=1.0, pitch=1.0),     # livelier
    '6e': dict(pace=0.9, noise=0.35, rhythm=0.4, pitch=1.0),    # steadier
    '6f': dict(pace=0.9, noise=0.667, rhythm=0.8, pitch=0.93),  # lower voice
}
SHORTEST = 6
DELIVERY = {'urgent': 1.25, 'quick': 1.15, 'slow': 0.85, 'gentle': 0.9}  # times the take's pace
SAMPLES = ['苹果。', '长大。', '请把书放在盒子下面。书应该在哪里？', '爸爸在银行工作，他长得很高。', '我比弟弟高，可是比姐姐矮。谁最高？',
           '守株待兔。', '尽管天气预报说会下雨，他们还是去爬山了。', '非淡泊无以明志，非宁静无以致远。']


def clip(text, how=''):
    return {'text': text, 'rate': DELIVERY.get(how, 1.0), 'id': hashlib.sha1(f'{text}|{DELIVERY.get(how, 1.0)}'.encode()).hexdigest()[:10]}


def lines(share):
    js = """global.window={};require(process.argv[1]);const I=window.ITEMS,out=[];
const add=(group,text,how,extra)=>out.push({group,text,how:how||'',extra:extra||[]});
I.listen.flat().forEach(i=>add('listen',i.say,i.how,i.c.filter(c=>c.t).map(c=>c.t)));
I.speak.flat().forEach(i=>add('speak',i.ask,i.how));I.write.flat().forEach(i=>add('write',i.cue||i.ch,i.how));
(window.TALK||[]).forEach(t=>add('talk',t.ask,t.how));process.stdout.write(JSON.stringify(out));"""
    out = subprocess.run(['node', '-e', js, os.path.join(ROOT, 'js', 'check-items.js')], capture_output=True, text=True, check=True)
    every = round(1 / share)
    count, seen = {}, {}
    for x in json.loads(out.stdout):
        n = count[x['group']] = count.get(x['group'], -1) + 1  # lines come in level order, so every nth spreads them
        if n % every != min(2, every - 1):
            continue
        for text, how in [(x['text'], x['how'])] + [(c, '') for c in x['extra']]:
            if sum('\u4e00' <= c <= '\u9fff' for c in text) < SHORTEST:
                continue  # this voice garbles single words and very short phrases
            seen.setdefault(text, clip(text, how))
    return list(seen.values())


def fetch(work, name, kind='tts-models'):
    d = os.path.join(work, name)
    if not os.path.isdir(d):
        print('downloading', name, flush=True)
        tar = d + '.tar.bz2'
        urllib.request.urlretrieve(f'{RELEASES}{kind}/{name}.tar.bz2', tar)
        with tarfile.open(tar) as t:
            t.extractall(work, filter='data')
        os.remove(tar)
    return d


def load(work, take):
    import sherpa_onnx as so
    d = os.path.join(work, MELO)
    m = so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(
        model=f'{d}/model.onnx', lexicon=f'{d}/lexicon.txt', tokens=f'{d}/tokens.txt', dict_dir=f'{d}/dict',
        noise_scale=TAKES[take]['noise'], noise_scale_w=TAKES[take]['rhythm']), num_threads=1)
    return so.OfflineTts(so.OfflineTtsConfig(model=m, rule_fsts=f'{d}/phone.fst,{d}/date.fst,{d}/number.fst'))


tts_cache, asr = {}, None


def syllables(s):
    from pypinyin import lazy_pinyin, Style
    return lazy_pinyin(''.join(c for c in s if '\u4e00' <= c <= '\u9fff'), style=Style.TONE3, neutral_tone_with_five=True)


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        prev, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (x != y))
    return row[-1]


def record(job):
    work, voice, line, path, check = job
    import numpy as np
    global asr
    take = TAKES[voice]
    if voice not in tts_cache:
        tts_cache[voice] = load(work, voice)
    # a lower or higher voice is made by replaying at another speed; the pace is corrected to match
    text = line['text'] if line['text'][-1] in '。？！”' else line['text'] + '。'
    au = tts_cache[voice].generate(text, sid=0, speed=take['pace'] * line['rate'] / take['pitch'])
    a = np.array(au.samples, dtype='float32')
    a *= 0.89 / max(1e-6, float(np.abs(a).max()))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(round(au.sample_rate * take['pitch'])), '-ac', '1', '-i', '-',
                    '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '32k', path + '.tmp.mp3'], input=a.tobytes(), check=True)
    os.replace(path + '.tmp.mp3', path)
    if not check:
        return None
    if asr is None:
        import sherpa_onnx as so
        d = os.path.join(work, ASR)
        asr = so.OfflineRecognizer.from_sense_voice(model=f'{d}/model.int8.onnx', tokens=f'{d}/tokens.txt', language='zh', num_threads=1)
    st = asr.create_stream()
    pad = np.zeros(au.sample_rate // 4, dtype='float32')
    st.accept_waveform(au.sample_rate, np.concatenate([pad, a, pad]))
    asr.decode_stream(st)
    want, got = syllables(line['text']), syllables(st.result.text)
    if want and distance(want, got) / len(want) > 0.2:
        return {'voice': voice, 'line': line['text'], 'heard': st.result.text, 'id': line['id']}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--work', default=os.path.expanduser('~/.cache/zh-voices'))
    ap.add_argument('--no-check', action='store_true')
    ap.add_argument('--share', type=float, default=0.1)
    a = ap.parse_args()
    os.makedirs(a.work, exist_ok=True)
    all_lines = lines(a.share)
    samples = [clip(t) for t in SAMPLES]
    jobs = []
    for v in TAKES:
        d = os.path.join(ROOT, 'audio', 'v', v)
        os.makedirs(d, exist_ok=True)
        want = {x['id'] + '.mp3' for x in all_lines}
        for f in os.listdir(d):
            if f not in want:
                os.remove(os.path.join(d, f))
        jobs += [(a.work, v, x, os.path.join(d, x['id'] + '.mp3'), not a.no_check) for x in all_lines
                 if not os.path.exists(os.path.join(d, x['id'] + '.mp3'))]
    for v in TAKES:
        for i, x in enumerate(samples, 1):
            path = os.path.join(ROOT, 'research', 'voice', 'audio', f'{v}-{i}.mp3')
            if not os.path.exists(path):
                jobs.append((a.work, v, x, path, False))
    print(len(all_lines), 'lines,', len(jobs), 'recordings to make', flush=True)
    if jobs:
        fetch(a.work, MELO)
        if not a.no_check:
            fetch(a.work, ASR, 'asr-models')
    doubtful = []
    with ProcessPoolExecutor(os.cpu_count()) as pool:
        for n, bad in enumerate(pool.map(record, jobs, chunksize=4), 1):
            if bad:
                doubtful.append(bad)
            if n % 100 == 0:
                print(n, '/', len(jobs), flush=True)
    report = os.path.join(ROOT, 'research', 'voice', 'doubtful.json')
    ids = {x['id'] for x in all_lines}
    old = json.load(open(report)) if os.path.exists(report) else []
    made = {(j[1], j[2]['id']) for j in jobs}
    keep = [x for x in old if x['id'] in ids and (x['voice'], x['id']) not in made]
    with open(report, 'w') as f:
        json.dump(sorted(keep + doubtful, key=lambda x: (x['voice'], x['id'])), f, ensure_ascii=False, indent=1)
    with open(os.path.join(ROOT, 'data', 'voice.js'), 'w') as f:
        f.write('// Made by tools/build_voice.py. Line -> recording: audio/v/<voice>/<id>.mp3\n')
        f.write('window.VOICE_CLIPS=' + json.dumps({x['text']: x['id'] for x in all_lines}, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('doubtful:', len(doubtful))


if __name__ == '__main__':
    sys.exit(main())
