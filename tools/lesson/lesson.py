#!/usr/bin/env python3
"""Turn one recorded lesson into a speaker-labelled transcript and a lesson report.

Runs on this computer only. It opens no network connection. Setup and models: tools/lesson/README.md

  From a recording:   python3 -I lesson.py lesson.webm --out ~/lessons/one --models ~/lesson-models --speakers 3
  From a transcript:  python3 -I lesson.py ~/lessons/one/transcript.txt --out ~/lessons/one --child S2

Listen to <out>/voices/S1.wav, S2.wav ... to hear who is who, then say so with --child.
Two children: --child S2,S4 (each gets a section).

A transcript line is  [start-end] Speaker: words   for example  [01:02.5-01:04.0] S2: 小狗在跑。
The end time may be left out when a person types it. "Child" and "Child2" as speaker names
count as children. Lines that start with # are notes.

Tones are never judged. Keep recordings and output out of every repo.
"""
import argparse, collections, os, re, statistics, subprocess, sys, tempfile

RATE = 16000
HAN = re.compile(r"[\u3400-\u9fff]")
UNIT = re.compile(r"[\u3400-\u9fff]|[A-Za-z]+(?:['’][A-Za-z]+)*|\d+")
ENGLISH = re.compile(r"[A-Za-z]+(?:['’][A-Za-z]+)*")
NEW_START = 5.0   # seconds of quiet after which the next speaker is "starting"
REPLY = 15.0      # a reply later than this is not counted as an answer

LINKING = "然后 后来 最后 因为 所以 可是 但是 不过 如果 虽然 而且 还有 或者 还是 一边 先 再".split()
MEASURES = "个 只 条 本 张 辆 朵 块 件 杯 碗 把 头 匹 棵 位 双 颗 片 支 瓶 座 间 台 首 句 页 次 根 架 家 群 盒 包".split()
MEASURE = re.compile("(?:[一二两三四五六七八九十百几半0-9]+|这|那|哪|每)([" + "".join(MEASURES) + "])")
# 一家, 大家-type words and ordinals are the usual false hits
NOT_MEASURE = re.compile("第[一二三四五六七八九十0-9]+[" + "".join(MEASURES) + "]|一家人|一句话说|一次性")
OPEN_Q = re.compile("为什么|怎么|怎样|在做什么|在干什么|在干嘛|发生了什么|想做什么|想说什么|然后呢|后来呢|你觉得|说说|说一说|讲讲|讲一讲"
                    r"|\b(?:why|how(?! many| much| old)|what happen\w*|what (?:do|did) you think|tell me|what (?:is|are|was|were) \w+ doing|what next)\b", re.I)
YESNO_Q = re.compile(r"[吗嘛]|还是|([\u4e00-\u9fff])[不没]\1|有没有|\b(?:do|does|did|is|are|was|were|can|could|will|would|have|has) (?:you|it|he|she|they|we|this|that)\b", re.I)
WORD_Q = re.compile(r"什么|谁|哪|几[个只条本张岁点]|多少|多大|\b(?:what|who|where|when|which|how many|how much|how old)\b", re.I)
REPAIR = re.compile(r"怎么说|什么意思|我不知道|不会说|how do you say", re.I)
STOP = set("我们 你们 他们 她们 自己 什么 怎么 这个 那个 这里 那里 这样 那样 一个 没有 可以 就是 不是 知道 觉得 时候 现在 今天 一下 "
           "一点 一起 东西 老师 妈妈 爸爸 宝贝 对对 好好 为什么 是不是 有没有 好不好 对不对 然后 因为 所以 可是 但是 还有 如果 看看 说说 "
           "是 有 在 要 去 来 说 看 想 会 能 到 做 让 给 叫 用 请 没 不 都 也 很 就 还 吧 呢 吗 啊 哦 嗯 的 了 得 地 着 过 "
           "the and you that this what with for are was not okay yes".split())
# simple word lists for the themes in the curriculum; used only for a labelled guess
THEMES = {
    "food": "吃 喝 饭 水果 苹果 香蕉 面条 饺子 牛奶 菜 蛋糕 鸡蛋 包子 米饭 糖 好吃",
    "animals": "狗 猫 鸟 鱼 兔子 熊 大象 老虎 狮子 青蛙 小狗 小猫 小鸟 小鱼 小兔子 小熊 动物 羊 马 牛 鸡 猴子 尾巴",
    "family": "妈妈 爸爸 哥哥 姐姐 弟弟 妹妹 爷爷 奶奶 外公 外婆 家人",
    "counting and numbers": "一共 多少 加 减 数 数一数 几个 数字 等于",
    "characters and writing": "写 字 笔画 横 竖 撇 捺 点 偏旁 拼音 汉字 笔顺 描 部首",
    "reading a story": "故事 书 从前 讲 主角 后来 最后 封面 页 读",
    "body and feelings": "眼睛 鼻子 嘴巴 手 脚 头 耳朵 高兴 生气 难过 害怕 开心 哭 笑",
    "weather and outside": "下雨 太阳 风 雪 冷 热 天气 公园 树 花 山 河 月亮 星星 云",
    "making and drawing": "画 颜色 红色 蓝色 绿色 黄色 剪 贴 纸 胶水 折 做手工 搭 积木",
    "games and play": "玩 游戏 赢 输 轮到 规则 球 跑 跳 捉迷藏",
    "places and position": "上面 下面 里面 外面 旁边 前面 后面 哪里 左边 右边",
}


# ---------------------------------------------------------------- the listening stages (need models)

def find(models, *needles):
    """The first .onnx file under `models` whose path holds every needle (int8 last, unless asked for)."""
    hits = [os.path.join(d, f) for d, _, fs in os.walk(models) for f in fs if f.endswith(".onnx")]
    hits = [h for h in hits if all(n in h[len(models):].lower() for n in needles)]
    if not hits:
        sys.exit(f"No model matching {' + '.join(needles)} under {models}. See tools/lesson/README.md for the list.")
    return sorted(hits, key=lambda h: ("int8" in os.path.basename(h), h))[0]


def load_audio(path):
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", os.path.abspath(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
                         check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype=np.float32)


def diarize(samples, models, speakers, threads):
    """Who spoke when: [(start, end, 'S1')], numbered in order of first speech."""
    import sherpa_onnx as so
    config = so.OfflineSpeakerDiarizationConfig(
        segmentation=so.OfflineSpeakerSegmentationModelConfig(
            pyannote=so.OfflineSpeakerSegmentationPyannoteModelConfig(model=find(models, "segmentation")), num_threads=threads),
        embedding=so.SpeakerEmbeddingExtractorConfig(model=find(models, "3dspeaker"), num_threads=threads),
        clustering=so.FastClusteringConfig(num_clusters=speakers or -1, threshold=0.5),
        min_duration_on=0.2, min_duration_off=0.4)
    if not config.validate():
        sys.exit("The speaker models could not be loaded.")
    last = [0]
    def progress(done, total):
        if done * 10 // total > last[0]:
            last[0] = done * 10 // total
            print(f"  voices: {last[0] * 10}%", file=sys.stderr)
        return 0
    found = so.OfflineSpeakerDiarization(config).process(samples, callback=progress).sort_by_start_time()
    names = {}
    return [(s.start, s.end, names.setdefault(s.speaker, f"S{len(names) + 1}")) for s in found]


def transcribe(samples, segments, models, threads):
    """Chinese and English words for each segment. Returns the lines of a transcript."""
    import sherpa_onnx as so
    model = find(models, "sense-voice")
    make = lambda lang: so.OfflineRecognizer.from_sense_voice(
        model=model, tokens=os.path.join(os.path.dirname(model), "tokens.txt"), num_threads=threads, language=lang, use_itn=True)
    recognizers = {"auto": make("auto")}
    def words(piece, lang="auto"):
        if lang not in recognizers:
            recognizers[lang] = make(lang)
        stream = recognizers[lang].create_stream()
        stream.accept_waveform(RATE, piece)
        recognizers[lang].decode_stream(stream)
        return stream.result
    out = []
    for n, (start, end, who) in enumerate(segments):
        for a, b in pieces(samples, start, end):
            part = samples[int(a * RATE):int(b * RATE)]
            got = words(part)
            # a short or childish phrase is sometimes taken for Japanese, Korean or Cantonese
            if not re.search("zh|en", got.lang):
                got = words(part, "zh")
            if UNIT.search(got.text):
                out.append({"start": a, "end": b, "who": who, "text": got.text.strip()})
        if n and n % 100 == 0:
            print(f"  words: {n} of {len(segments)}", file=sys.stderr)
    return out


def pieces(samples, start, end, longest=20.0):
    """Cut a long stretch at its quietest moments, so the recogniser is not given more than `longest` seconds."""
    import numpy as np
    while end - start > longest:
        a = int((start + longest / 2) * RATE)
        window = samples[a:int((start + longest) * RATE)]
        step = RATE // 10
        loud = [float(np.abs(window[i:i + step]).mean()) for i in range(0, len(window) - step, step)]
        cut = (a + loud.index(min(loud)) * step + step // 2) / RATE
        yield start, cut
        start = cut
    yield start, end


def pitches(samples, segments):
    """Median pitch of each voice, from up to two minutes of its speech."""
    import numpy as np
    out = {}
    for who in sorted({s[2] for s in segments}):
        parts, total = [], 0
        for start, end, _ in sorted((s for s in segments if s[2] == who), key=lambda s: s[0] - s[1]):
            parts.append(samples[int(start * RATE):int(end * RATE)]); total += end - start
            if total > 120:
                break
        hz = middle_pitch(np.concatenate(parts))
        if hz:
            out[who] = (hz, sum(s[1] - s[0] for s in segments if s[2] == who))
    return out


def middle_pitch(piece):
    import numpy as np, parselmouth
    if len(piece) < RATE // 2:
        return None
    f0 = parselmouth.Sound(piece.astype("float64"), RATE).to_pitch(time_step=0.01, pitch_floor=75, pitch_ceiling=600).selected_array["frequency"]
    f0 = f0[f0 > 0]
    return float(np.median(f0)) if len(f0) > 30 else None


def flag_odd_lines(samples, lines, pitch):
    """Mark lines whose pitch is far from their own voice and near another one. The label is not changed; a person decides."""
    for u in lines:
        hz = middle_pitch(samples[int(u["start"] * RATE):int(u["end"] * RATE)])
        if not hz or u["who"] not in pitch:
            continue
        off = {w: abs(hz / p - 1) for w, (p, _) in pitch.items()}
        near = min(off, key=off.get)
        if near != u["who"] and off[u["who"]] > 0.3 and off[near] < 0.2:
            u["check"] = near


def save_voices(samples, segments, folder):
    """About ten seconds of each voice, for a person to check who is who."""
    import wave
    import numpy as np
    os.makedirs(folder, exist_ok=True)
    for who in {s[2] for s in segments}:
        longest = sorted((s for s in segments if s[2] == who), key=lambda s: s[0] - s[1])[:4]
        joined = np.concatenate([samples[int(a * RATE):int(min(b, a + 4) * RATE)] for a, b, _ in sorted(longest)])
        with wave.open(os.path.join(folder, who + ".wav"), "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes((np.clip(joined, -1, 1) * 32767).astype("<i2").tobytes())


def guess_roles(pitch):
    """{speaker: (role, confidence, reason)} from pitch alone. Women talking to children and older children overlap,
    so the best this ever says is 'fair'."""
    roles = {}
    for who, (hz, seconds) in pitch.items():
        others = [h for w, (h, _) in pitch.items() if w != who]
        why = f"middle pitch {hz:.0f} Hz over {seconds:.0f} s"
        if hz >= 270:
            clear = seconds >= 15 and (not others or all(o >= 270 or hz - o >= 40 for o in others))
            roles[who] = ("child", "fair" if clear else "low", why)
        elif hz >= 235:
            roles[who] = ("unclear", "low", why + ", a range that women and children share")
        else:
            roles[who] = ("adult", "fair" if hz < 210 and seconds >= 15 else "low", why)
    return roles


# ---------------------------------------------------------------- transcript in and out

def clock(t):
    return f"{int(t // 60):02d}:{t % 60:04.1f}" if t % 60 < 59.95 else f"{int(t // 60) + 1:02d}:00.0"

def seconds(text):
    out = 0.0
    for part in text.split(":"):
        out = out * 60 + float(part)
    return out

LINE = re.compile(r"^\[\s*([\d:.]+)\s*(?:[-–]\s*([\d:.]+)\s*)?\]\s*([^:：]{1,30})[:：]\s*(.*)$")
ROLE = re.compile(r"^#\s*role\s+(\S+)\s*=\s*(child|adult|unclear)\s*(?:\((\w+)[;,]?\s*(.*)\))?\s*$")

CHECK = "# check the next line"

def write_transcript(path, lines, roles):
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("# Made by lesson.py. The words are a machine's draft: correct them by hand, then run lesson.py on this file.\n"
                 "# Private: keep this file out of every repo.\n")
        for who, (role, sure, why) in sorted(roles.items()):
            fh.write(f"# role {who} = {role} ({sure}; {why})\n")
        for u in lines:
            if u.get("check"):
                fh.write(f"{CHECK}: its pitch is closer to {u['check']}\n")
            fh.write(f"[{clock(u['start'])}-{clock(u['end'])}] {u['who']}: {u['text']}\n")

def read_transcript(path):
    lines, roles, bad, check = [], {}, [], False
    with open(path, encoding="utf-8-sig") as fh:
        for n, raw in enumerate(fh, 1):
            raw = raw.strip()
            role, line = ROLE.match(raw), LINE.match(raw)
            if raw.startswith(CHECK):
                check = True
                continue
            if role:
                roles[role[1]] = (role[2], role[3] or "low", role[4] or "")
            elif line:
                start, end = seconds(line[1]), seconds(line[2]) if line[2] else None
                if end is not None and end < start:
                    bad.append(n)
                    continue
                lines.append({"start": start, "end": end, "who": line[3].strip(), "text": line[4].strip(), "check": check})
            elif raw and not raw.startswith("#"):
                bad.append(n)
            check = False
    if bad:
        print(f"Skipped {len(bad)} line(s) that do not look like '[00:01.0-00:02.0] S1: words': {bad[:10]}", file=sys.stderr)
    lines.sort(key=lambda u: u["start"])
    return lines, roles


def settle_roles(voices, roles, chosen):
    """Every voice gets (role, confidence, reason). A person's choice wins and is marked as certain."""
    if chosen:
        unknown = [c for c in chosen if c not in voices]
        if unknown:
            sys.exit(f"--child {','.join(unknown)}: no such voice. Voices here: {', '.join(voices)}")
        return {v: ("child" if v in chosen else "adult", "confirmed", "set with --child") for v in voices}
    out = {}
    for v in voices:
        if re.match(r"child|孩子|小朋友", v, re.I):
            out[v] = ("child", "confirmed", "named in the transcript")
        elif re.match(r"adult|parent|大人|老师", v, re.I):
            out[v] = ("adult", "confirmed", "named in the transcript")
        else:
            out[v] = roles.get(v, ("unclear", "low", "nothing to go on"))
    return out


# ---------------------------------------------------------------- the analysis (words and times only, no models)

def segmenter():
    try:
        import logging, warnings
        warnings.simplefilter("ignore", SyntaxWarning)
        import jieba, jieba.posseg as pos
        jieba.setLogLevel(logging.ERROR)
        return pos
    except ImportError:
        return None

def chinese_words(text, pos):
    """[(word, is it a thing/action/quality word)]"""
    if pos:
        return [(w.word, w.flag[:1] in "nva") for w in pos.cut(text) if HAN.search(w.word)]
    return [(c, True) for c in HAN.findall(text)]

def units(text):
    return UNIT.findall(text)

def question_kind(text):
    """None, 'open', 'word' (one word can answer it) or 'yesno'. Rules, not understanding."""
    marked = bool(re.search("[?？]", text))
    ends = bool(re.search("[吗呢嘛][。！!~ ]*$", text))
    # keep only the last sentence that asks
    asks = [s for s in re.findall(r"[^。！!.?？]+[。！!.?？]*", text) if re.search("[?？]", s)] or [text]
    s = asks[-1]
    invites = re.search("(?:说说|说一说|讲讲|讲一讲|tell me)", s, re.I)
    if not (marked or ends or invites):
        # speech with no question mark: only the clearest openings count
        if not re.match(r"\s*(?:为什么|这是什么|那是什么|你想|what|why|where|who|how)\b", s, re.I) or not (WORD_Q.search(s) or OPEN_Q.search(s)):
            return None
    if YESNO_Q.search(s) and not re.search(r"为什么|怎么|\b(?:what|who|where|when|which|how|why)\b", s, re.I):
        return "yesno"
    if OPEN_Q.search(s):
        return "open"
    return "word" if WORD_Q.search(s) else "yesno"

def med(values):
    return statistics.median(values) if values else None

def gap(a, b):
    """Seconds from the end of a to the start of b, or None if the end was not written down. Overlap counts as 0."""
    return None if a["end"] is None else max(0.0, b["start"] - a["end"])

def analyse(lines, roles, pos):
    for u in lines:
        u["units"], u["role"] = len(units(u["text"])), roles[u["who"]][0]
        u["q"] = question_kind(u["text"])
        u["words"] = chinese_words(u["text"], pos)
    timed = all(u["end"] is not None for u in lines)
    result = {"timed": timed, "voices": {}, "adults": {}, "lines": lines}
    # a turn is everything one voice says until another voice speaks
    turns = []
    for u in lines:
        if turns and turns[-1][-1]["who"] == u["who"]:
            turns[-1].append(u)
        else:
            turns.append([u])
    everything = sum((u["end"] - u["start"]) if timed else u["units"] for u in lines) or 1
    starts = [t[0] for i, t in enumerate(turns) if i == 0 or (gap(turns[i - 1][-1], t[0]) or 0) >= NEW_START]
    adult_words = collections.Counter(w for u in lines if u["role"] == "adult" for w, c in u["words"] if c and w not in STOP)

    for who in dict.fromkeys(u["who"] for u in lines):
        mine = [u for u in lines if u["who"] == who]
        words = collections.Counter(w for u in mine for w, _ in u["words"])
        text = "\n".join(u["text"] for u in mine)
        waits, answered = [], 0
        for a, b in zip(turns, turns[1:]):
            if b[0]["who"] == who and a[-1]["role"] == "adult" and a[-1]["q"]:
                w = gap(a[-1], b[0])
                if w is None or w <= REPLY:
                    answered += 1
                    if w is not None: waits.append(w)
        with_units = [u for u in mine if u["units"]]
        eng = [u for u in with_units if ENGLISH.search(u["text"])]
        mixed = [u for u in eng if HAN.search(u["text"])]
        result["voices"][who] = {
            "share": sum((u["end"] - u["start"]) if timed else u["units"] for u in mine) / everything,
            "turns": sum(t[0]["who"] == who for t in turns), "all_turns": len(turns), "utterances": len(with_units),
            "starts": [u for u in starts if u["who"] == who], "all_starts": len(starts),
            "answered": answered, "waits": waits,
            "lengths": [u["units"] for u in with_units],
            "longest": sorted(with_units, key=lambda u: -u["units"])[:3],
            "words": words, "characters": set(HAN.findall(text)),
            "english": eng, "mixed": mixed, "english_words": collections.Counter(w.lower() for w in ENGLISH.findall(text)),
            "linking": count_linking(mine),
            "measures": collections.Counter(MEASURE.findall(NOT_MEASURE.sub("", text))),
            "questions": [u for u in mine if u["q"]], "repairs": [u for u in mine if REPAIR.search(u["text"])],
            "not_said": [(w, n) for w, n in adult_words.most_common() if n >= 2 and w not in words and HAN.search(w)][:15],
        }

    # what happens after each adult question that ends an utterance
    asked = []
    for i, u in enumerate(lines):
        if u["role"] == "child" or not u["q"]:
            continue
        nxt = lines[i + 1] if i + 1 < len(lines) else None
        wait = gap(u, nxt) if nxt else None
        if nxt is None or (wait is not None and wait > REPLY): then = "silence"
        else: then = {"child": "child", "unclear": "unclear"}.get(nxt["role"], "same adult" if nxt["who"] == u["who"] else "other adult")
        asked.append({"q": u, "then": then, "wait": wait if then != "silence" else None})
    result["asked"] = asked
    result["recasts"], result["echoes"], result["switched"] = recasts(turns)
    result["topics"] = topics(lines)
    result["parts"] = parts(lines, timed)
    return result

def count_linking(mine):
    """Two-character linking words anywhere; 先 and 再 only as a pair (先...再), because alone they are often something else."""
    out = collections.Counter()
    for u in mine:
        for w in LINKING:
            if len(w) > 1:
                n = u["text"].count(w)
                # 还是 in a question is "or", a choice; it still links, so it counts
                if n: out[w] += n
        if re.search("先.*再", u["text"]):
            out["先…再"] += 1
    return out

def recasts(turns):
    """An adult reply that reuses at least half of what the child just said. The same words = echo, changed = possible recast."""
    changed, same, switched = [], [], []
    for a, b in zip(turns, turns[1:]):
        if a[0]["role"] != "child" or b[0]["role"] != "adult":
            continue
        said, reply = a[-1], b[0]
        if (gap(said, reply) or 0) > NEW_START:
            continue
        c1, c2 = HAN.findall(said["text"]), HAN.findall(reply["text"])
        if len(c1) < 2 and ENGLISH.search(said["text"]) and len(c2) >= 2 and not ENGLISH.search(reply["text"]):
            switched.append((said, reply))
        elif len(c1) >= 2:
            shared = sum((collections.Counter(c1) & collections.Counter(c2)).values()) / len(c1)
            if "".join(c1) == "".join(c2) and not ENGLISH.search(said["text"]): same.append((said, reply))
            elif shared >= 0.5 and len(c2) >= len(c1): changed.append((said, reply))
    return changed, same, switched

def topics(lines):
    words = collections.Counter(w for u in lines for w, content in u["words"] if content and w not in STOP and len(w) > 1)
    text = "\n".join(u["text"] for u in lines)
    present = collections.Counter(w for u in lines for w, _ in u["words"])
    scores = {}
    for theme, vocab in THEMES.items():
        hits = {w: (text.count(w) if len(w) > 1 else present[w]) for w in vocab.split()}
        hits = {w: n for w, n in hits.items() if n}
        if len(hits) >= 2:
            scores[theme] = hits
    ranked = sorted(scores.items(), key=lambda kv: -sum(kv[1].values()))
    return {"words": words.most_common(15), "themes": ranked[:3]}

def parts(lines, timed, minutes=5):
    out = []
    end = max((u["end"] or u["start"]) for u in lines)
    size = minutes * 60
    for k in range(int(end // size) + 1):
        here = [u for u in lines if k * size <= u["start"] < (k + 1) * size]
        if not here:
            continue
        amount = lambda us: sum((u["end"] - u["start"]) if timed else u["units"] for u in us)
        words = collections.Counter(w for u in here for w, c in u["words"] if c and w not in STOP and len(w) > 1)
        out.append((k * minutes, (k + 1) * minutes, amount([u for u in here if u["role"] == "child"]) / (amount(here) or 1), [w for w, _ in words.most_common(6)]))
    return out


# ---------------------------------------------------------------- the report

def quote(u):
    return f"“{u['text']}” [{clock(u['start'])}]"

def sec(values):
    return f"{med(values):.1f} s (middle of {len(values)})" if values else "not enough examples"

def listing(counter, n=12):
    return "、".join(f"{w} {c}" for w, c in counter.most_common(n)) or "none"

def possible_areas(v):
    """Areas from chinese_speaking.md (Index repo, My Curiosities/planning) that the counts point at. Simple rules, always shown as a guess."""
    if v["utterances"] < 10:
        return []
    out, length = [], med(v["lengths"])
    if v["all_starts"] >= 4 and len(v["starts"]) / v["all_starts"] < 0.25:
        out.append(("Starting", f"began {len(v['starts'])} of {v['all_starts']} new stretches of talk"))
    if len(v["english"]) / v["utterances"] >= 0.25:
        out.append(("Words", f"English in {len(v['english'])} of {v['utterances']} utterances"))
    if length <= 4:
        out.append(("Sentence length", f"half of the utterances have {length:g} characters or fewer"))
    if len(v["linking"]) <= 1:
        out.append(("Linking", f"linking words heard: {listing(v['linking'])}"))
    if not [m for m in v["measures"] if m != "个"]:
        out.append(("Grammar (measure words)", f"measure words heard: {listing(v['measures'])}"))
    return out

def report(r, roles, source, have_words):
    lines, voices, timed = r["lines"], r["voices"], r["timed"]
    children = [w for w in voices if roles[w][0] == "child"]
    adults = [w for w in voices if roles[w][0] == "adult"]
    unclear = [w for w in voices if roles[w][0] == "unclear"]
    out = ["# Lesson report", "",
           "Private: keep out of every repo. This describes one lesson. It is not a test and has no score. Tones are not judged.", "",
           "- **[measured]** from times in the recording; depends on the voices being split correctly.",
           "- **[counted]** from the words in the transcript. " + ("A machine wrote them. It mishears children more than adults, can quietly correct a child's mistake, and can write one English word inside a Chinese sentence as similar-sounding characters."
                                                                    if source == "audio" else "As good as the transcript."),
           "- **[guess]** a simple rule made it. Check it against the examples.", "", "## Who is speaking", "",
           "| Voice | Taken to be | How sure | Why |", "|---|---|---|---|"]
    out += [f"| {w} | {roles[w][0]} | {roles[w][1]} | {roles[w][2]} |" for w in voices]
    doubtful = [w for w in voices if roles[w][1] != "confirmed"]
    if doubtful:
        out += ["", f"**Not confirmed by a person: {', '.join(doubtful)}.** " + ("Listen to the clips in `voices/`" if source == "audio" else "Check the transcript")
                + " and run again with `--child` and the child's label. Everything below rests on this."]
    odd = [u for u in lines if u.get("check")]
    if odd:
        out += ["", f"**{len(odd)} line(s) may have the wrong voice**: the pitch is closer to someone else. Look for `# check` in the transcript, fix the label, delete the check line, run again."]
    if not children:
        out += ["", "**No voice was taken to be a child, so there is no child section.** One line from each voice:", ""]
        out += [f"- {w}: {quote(voices[w]['longest'][0])}" for w in voices if voices[w]["longest"]]
    if unclear:
        out += ["", f"Unclear voices ({', '.join(unclear)}) are left out of the child and adult sections."]

    end = max((u["end"] or u["start"]) for u in lines)
    out += ["", "## What the lesson was about [guess]", "", f"Length: {clock(end)}. {len(lines)} utterances.", ""]
    for theme, hits in r["topics"]["themes"]:
        out.append(f"- **{theme}**: {listing(collections.Counter(hits), 8)}")
    if not r["topics"]["themes"]:
        out.append("- No theme in the word lists stands out.")
    if have_words:
        out.append("- Words used most: " + ("、".join(f"{w} {n}" for w, n in r["topics"]["words"]) or "none"))
    out += ["", "| Minutes | Child's share of talk | Words that stand out |", "|---|---|---|"]
    out += [f"| {a}–{b} | {share:.0%} | {'、'.join(w) if have_words else '(needs jieba)'} |" for a, b, share, w in r["parts"]]

    for w in children:
        v = voices[w]
        out += ["", f"## The child: {w}" + ("" if roles[w][1] == "confirmed" else f" (guess, {roles[w][1]} confidence)"), "",
                "| | | |", "|---|---|---|",
                f"| Share of talk | {v['share']:.0%} | {'[measured]' if timed else '[counted] by words, because times are missing'} |",
                f"| Turns | {v['turns']} of {v['all_turns']}; {v['utterances']} utterances | [measured] |",
                f"| Starts talk after {NEW_START:g} s of quiet | " + (f"{len(v['starts'])} of {v['all_starts']}; {sum(bool(HAN.search(u['text'])) for u in v['starts'])} of them using Chinese | [measured] |" if timed else "needs end times | |"),
                f"| Answers an adult's question after | " + (f"{sec(v['waits'])} | [measured] |" if timed else "needs end times | |"),
                f"| Utterance length, characters and English words | middle {med(v['lengths']) or 0:g}, longest {max(v['lengths'], default=0)} | [counted] |",
                f"| Different Chinese {'words' if have_words else 'characters (install jieba for words)'} | {len(v['words'])} | [counted] |",
                f"| Utterances with English | {len(v['english'])} of {v['utterances']} ({len(v['mixed'])} mixed with Chinese) | [counted] |",
                f"| English words | {listing(v['english_words'])} | [counted] |",
                f"| Linking words | {listing(v['linking'])} | [counted] |",
                f"| Measure words | {listing(v['measures'])} | [counted], may include false hits |",
                f"| Questions the child asked | {len(v['questions'])} | [guess] |", "", "**In the child's words**", ""]
        seen = []
        def show(label, us, n=2):
            for u in [u for u in us if u not in seen][:n]:
                seen.append(u); out.append(f"- {label}: {quote(u)}")
        show("longest", v["longest"], 3)
        mine = [u for u in lines if u["who"] == w]
        show("linking", [u for u in mine if count_linking([u])])
        show("with English", v["mixed"] + [u for u in v["english"] if u not in v["mixed"]], 3)
        show("asked", v["questions"])
        show("when stuck", v["repairs"])
        show("started", v["starts"])
        if have_words and v["not_said"]:
            out += ["", "**Adults said these twice or more; this child did not say them [counted].** They may still be understood. Candidates for a sheet or a story:", "",
                    "、".join(f"{x} {n}" for x, n in v["not_said"])]
        out += ["", "**Areas the counts point at [guess].** Pick two at most, and only if the examples agree:", ""]
        areas = possible_areas(v)
        out += [f"- {a}: {why}" for a, why in areas] or [
            "- Too little speech to say (fewer than 10 utterances)." if v["utterances"] < 10 else "- None by these rules. Choose from the examples."]

    asked = [a for a in r["asked"] if a["q"]["role"] == "adult"]
    kinds = collections.Counter(a["q"]["q"] for a in asked)
    out += ["", "## The adults: " + (", ".join(adults) or "none identified"), ""]
    if adults:
        after = lambda k: [a["wait"] for a in asked if a["then"] == k and a["wait"] is not None]
        n = collections.Counter(a["then"] for a in asked)
        out += ["| | | |", "|---|---|---|",
                f"| Questions asked | {len(asked)} | [guess] from question marks and question words |",
                f"| Open (why, how, what happened, tell me) | {kinds['open']} | [guess] |",
                f"| One word can answer | {kinds['word']} | [guess] |", f"| Yes, no or a choice | {kinds['yesno']} | [guess] |",
                f"| A child spoke next | {n['child']}" + (f", after {sec(after('child'))}" if timed else "") + f" | {'[measured]' if timed else '[counted]'} |",
                f"| The same adult went on | {n['same adult']}" + (f", after {sec(after('same adult'))}" if timed else "") + f" | {'[measured]' if timed else '[counted]'} |",
                f"| Another adult spoke | {n['other adult']} | {'[measured]' if timed else '[counted]'} |",
                f"| Nobody for {REPLY:g} s | {n['silence']} | {'[measured]' if timed else '[counted]'} |",
                f"| Said it back changed (possible recast) | {len(r['recasts'])} | [guess] |",
                f"| Said it back the same (echo) | {len(r['echoes'])} | [guess] |",
                f"| Child used English, adult replied in Chinese | {len(r['switched'])} | [counted] |", ""]
        if len(adults) > 1:
            shares = ", ".join(f"{w} {voices[w]['share']:.0%}" for w in adults)
            out += [f"Share of talk [{'measured' if timed else 'counted'}]: {shares}", ""]
        for k, label in (("open", "open"), ("word", "one word"), ("yesno", "yes, no or choice")):
            out += [f"- {label}: {quote(a['q'])}" for a in asked if a["q"]["q"] == k][:3]
        if r["recasts"] or r["switched"]:
            out += ["", "**Said back to the child** (check these; a shared word is enough to be listed)", ""]
            out += [f"- child {quote(a)} → {b['who']} {quote(b)}" for a, b in (r["recasts"] + r["switched"])[:8]]
        if asked:
            notes = []
            if len(asked) >= 8 and kinds["open"] / len(asked) < 0.25:
                notes.append(f"{kinds['open']} of {len(asked)} questions were open. Try one more 为什么 or 然后呢.")
            same = after("same adult")
            if len(same) >= 3 and med(same) < 5:
                notes.append(f"After {len(same)} questions the adult went on, usually within {med(same):.1f} s. The home plan suggests waiting five.")
            if notes:
                out += ["", "**One habit to try [guess]**", ""] + [f"- {x}" for x in notes]
    out += ["", "## Next", "", "Pick two areas, then use `lesson_loop.md` (Index repo, My Curiosities/planning) to turn them into a sheet, a story or a project."]
    return "\n".join(out) + "\n"


# ----------------------------------------------------------------

def refuse_repo(folder):
    """Output holds real people's words. Allow it in a repo only inside a private/ folder."""
    parts_ = os.path.abspath(folder).split(os.sep)
    if "private" in parts_:
        return
    for n in range(len(parts_), 0, -1):
        if os.path.exists(os.path.join(os.sep, *parts_[:n], ".git")):
            sys.exit(f"{folder} is inside a git repo. Choose a folder outside it, so no recording or transcript is published.")

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", help="a recording, or a transcript ending in .txt")
    ap.add_argument("--out", required=True, help="a folder outside any repo")
    ap.add_argument("--models", help="folder with the downloaded models (recordings only)")
    ap.add_argument("--speakers", type=int, help="how many people spoke; helps a lot")
    ap.add_argument("--child", help="the child's label, for example S2, or S2,S4 for two children")
    ap.add_argument("--threads", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    a = ap.parse_args()
    refuse_repo(a.out)
    from_audio = not a.source.lower().endswith(".txt")
    if from_audio and not a.models:
        ap.error("a recording needs --models")
    os.makedirs(a.out, exist_ok=True)
    chosen = [c.strip() for c in (a.child or "").split(",") if c.strip()]
    transcript = os.path.join(a.out, "transcript.txt")
    if from_audio:
        if os.path.exists(transcript):
            sys.exit(f"{transcript} exists and may hold corrections. Choose another --out, or run on that file.")
        samples = load_audio(a.source)
        print(f"{len(samples) / RATE / 60:.1f} minutes of sound", file=sys.stderr)
        segments = diarize(samples, a.models, a.speakers, a.threads)
        if not segments:
            sys.exit("No speech was found.")
        save_voices(samples, segments, os.path.join(a.out, "voices"))
        pitch = pitches(samples, segments)
        roles = guess_roles(pitch)
        lines = transcribe(samples, segments, a.models, a.threads)
        flag_odd_lines(samples, lines, pitch)
        write_transcript(transcript, lines, roles)  # saved before anything else can fail
    else:
        lines, roles = read_transcript(a.source)
    if not lines:
        sys.exit("No words were found.")
    voices = list(dict.fromkeys(u["who"] for u in lines))
    roles = settle_roles(voices, roles, chosen)
    pos = segmenter()
    if not pos:
        print("jieba is not installed: counting characters, not words.", file=sys.stderr)
    text = report(analyse(lines, roles, pos), roles, "audio" if from_audio or "Made by lesson.py" in open(a.source, encoding="utf-8").readline() else "text", bool(pos))
    with open(os.path.join(a.out, "report.md"), "w", encoding="utf-8") as fh:
        fh.write(text)
    print("Wrote " + os.path.join(a.out, "report.md"))
    for w in voices:
        print(f"  {w}: {roles[w][0]}, {roles[w][1]} ({roles[w][2]})")

if __name__ == "__main__":
    main()
